"""Build a Finder Quick Action around a consumer's bundled worker."""
import argparse
import json
import os
from pathlib import Path
import plistlib
import shlex
import subprocess
import sys
import uuid

VERSION = Path(__file__).with_name('VERSION').read_text().strip()
FINDER = 'com.apple.finder'
FINDER_PATH = '/System/Library/CoreServices/Finder.app'
FILES = 'com.apple.Automator.fileSystemObject'
NOTHING = 'com.apple.Automator.nothing'


def _launcher(workflow, command):
    resources = workflow / 'Contents/Resources'
    words = []
    for index, item in enumerate(command):
        if index == 0 and Path(item).is_absolute():
            path = Path(item)
            words.append(shlex.quote(item))
        else:
            if item in ('.', '..') or '/' in item:
                raise ValueError(f'Expected a bundled resource filename, got {item!r}')
            path = resources / item
            if path.is_symlink():
                raise ValueError(f'Bundle the resource instead of linking it: {path}')
            words.append('"$resources"/' + shlex.quote(item))
        if not path.is_file():
            raise ValueError(f'Missing file: {path}')
        if index == 0 and not os.access(path, os.X_OK):
            raise ValueError(f'Not executable: {path}')
    folder = shlex.quote(workflow.name + '/Contents/Resources')
    return f'resources="$HOME/Library/Services/"{folder}\nexec {" ".join(words)} "$@"\n'


def _shell_action(name, launcher):
    # Automator stores the editor's parameter defaults separately from the run values.
    defaults = {'inputMethod': 0, 'CheckedForUserDefaultShell': False, 'source': '',
                'COMMAND_STRING': '', 'shell': '/bin/sh'}
    strings = {'Container': 'List', 'Types': ['com.apple.cocoa.string']}
    bundle = '/System/Library/Automator/Run Shell Script.action'
    return {
        'AMAccepts': dict(strings, Optional=True), 'AMProvides': strings,
        'AMActionVersion': '2.0.3', 'CFBundleVersion': '2.0.3',
        'AMApplication': ['Automator'], 'UnlocalizedApplications': ['Automator'],
        'AMParameterProperties': {key: {} for key in defaults},
        'ActionBundlePath': bundle, 'ActionName': 'Run Shell Script',
        'ActionParameters': dict(defaults, inputMethod=1, CheckedForUserDefaultShell=True,
                                 COMMAND_STRING=launcher),
        'BundleIdentifier': 'com.apple.RunShellScript',
        'CanShowSelectedItemsWhenRun': False, 'CanShowWhenRun': True,
        'Category': ['AMCategoryUtilities'], 'Class Name': 'RunShellScriptAction',
        'Keywords': ['Shell', 'Script', 'Command', 'Run', 'Unix'],
        **{key: str(uuid.uuid5(uuid.NAMESPACE_URL, f'{name}.workflow/{key}')).upper()
           for key in ('UUID', 'InputUUID', 'OutputUUID')},
        'arguments': {
            str(i): {'default value': value, 'name': key, 'required': '0',
                     'type': '0', 'uuid': str(i)}
            for i, (key, value) in enumerate(defaults.items())
        },
        'isViewVisible': True, 'location': '309.000000:305.000000',
        'nibPath': bundle + '/Contents/Resources/Base.lproj/main.nib',
    }


def _outputs(workflow, file_types, input_type, launcher):
    contents = workflow / 'Contents'
    icon = (contents / 'Resources/workflowCustomImage.png').read_bytes()
    if not icon.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Expected a PNG in Resources/workflowCustomImage.png')
    info = {'NSServices': [{
        'NSBackgroundColorName': 'background', 'NSIconName': 'workflowCustomImage',
        'NSMenuItem': {'default': workflow.stem}, 'NSMessage': 'runWorkflowAsService',
        'NSRequiredContext': {'NSApplicationIdentifier': FINDER},
        'NSSendFileTypes': file_types,
    }]}
    document = {
        'AMApplicationBuild': '541', 'AMApplicationVersion': '2.10', 'AMDocumentVersion': '2',
        'actions': [{'action': _shell_action(workflow.stem, launcher), 'isViewVisible': True}],
        'connectors': {},
        'workflowMetaData': {
            'applicationBundleID': FINDER, 'applicationBundleIDsByPath': {FINDER_PATH: FINDER},
            'applicationPath': FINDER_PATH, 'applicationPaths': [FINDER_PATH],
            'serviceApplicationBundleID': FINDER, 'serviceApplicationPath': FINDER_PATH,
            'customImageFileData': icon, 'customImageFileExtension': 'png',
            'inputTypeIdentifier': input_type, 'serviceInputTypeIdentifier': input_type,
            'outputTypeIdentifier': NOTHING, 'serviceOutputTypeIdentifier': NOTHING,
            'presentationMode': 15, 'processesInput': False, 'serviceProcessesInput': False,
            'useAutomaticInputType': False, 'workflowTypeIdentifier': 'com.apple.Automator.servicesMenu',
        },
    }
    return {
        contents / 'Info.plist': plistlib.dumps(info),
        contents / 'document.wflow': plistlib.dumps(document),
        contents / 'QuickLook/Thumbnail.png': icon,
    }


def build(root, *, verify=False):
    """Generate the workflow metadata or check it without writing. Return the bundle path."""
    config = json.loads((Path(root) / 'quick-action.json').read_text(encoding='utf-8'))
    if not isinstance(config, dict) or config.get('version') != VERSION:
        raise ValueError(f'quick-action.json must pin builder version {VERSION}')
    unknown = config.keys() - {'version', 'name', 'fileTypes', 'inputType', 'command'}
    if unknown:
        raise ValueError(f'Unknown settings: {sorted(unknown)}')
    name = config.get('name')
    if not isinstance(name, str) or not name.strip() or '/' in name or name.endswith('.workflow'):
        raise ValueError('Expected a Finder menu name without a path or .workflow extension')
    for key in ('fileTypes', 'command'):
        items = config.get(key)
        if not isinstance(items, list) or not items or not all(isinstance(s, str) and s.strip() for s in items):
            raise ValueError(f'{key} must be a nonempty list of strings')
    input_type = config.get('inputType', FILES)
    if not isinstance(input_type, str) or not input_type.strip():
        raise ValueError('Expected a nonempty Automator inputType')
    workflow = Path(root) / (name + '.workflow')
    launcher = _launcher(workflow, config['command'])
    for path, data in _outputs(workflow, config['fileTypes'], input_type, launcher).items():
        if path.is_symlink():
            raise ValueError(f'Expected a generated file, found a symlink: {path}')
        if path.is_file() and path.read_bytes() == data:
            continue
        if verify:
            raise ValueError(f'Missing or stale {path}. Run --build.')
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return workflow


def _install(workflow):
    target = Path.home() / 'Library/Services' / workflow.name
    if target.is_symlink():
        raise ValueError(f'Refusing to install through a symlink: {target}')
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['/usr/bin/ditto', '--noextattr', workflow, target], check=True)
    target.touch()
    subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e',
                    'ObjC.import("AppKit"); $.NSUpdateDynamicServices()'], check=True)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--build', action='store_true', help='update generated files')
    modes.add_argument('--verify', action='store_true', help='check generated files without writing')
    modes.add_argument('--install', action='store_true', help='verify and copy to ~/Library/Services')
    modes.add_argument('--run', nargs=argparse.REMAINDER, help='install and run with Automator arguments')
    args = parser.parse_args()
    workflow = build(Path.cwd(), verify=not args.build)
    if sys.platform == 'darwin':
        subprocess.run(['/usr/bin/plutil', '-lint', workflow / 'Contents/Info.plist',
                        workflow / 'Contents/document.wflow'], check=True)
    if args.install or args.run is not None:
        installed = _install(workflow)
        if args.run is not None:
            subprocess.run(['/usr/bin/automator', *args.run, installed], check=True)


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
