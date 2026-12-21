import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import quick_action


class QuickActionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.name = "O'Brien & `false` $draft"
        self.project = self.root / 'Library/Services'
        self.contents = self.project / (self.name + '.workflow') / 'Contents'
        self.resources = self.contents / 'Resources'
        self.resources.mkdir(parents=True)
        self.icon = self.resources / 'workflowCustomImage.png'
        self.icon.write_bytes(b'\x89PNG\r\n\x1a\nfixture')
        self.worker = self.resources / "Worker's $1.sh"
        self.worker.write_text('#!/bin/sh\nprintf "%s\\0" "$@"\nexit 7\n')
        self.worker.chmod(0o755)
        self.manifest = dict(version='0.1.0', name=self.name, fileTypes=['public.text'],
                             command=[self.worker.name])
        self.configure()

    def configure(self, **settings):
        (self.project / 'quick-action.json').write_text(json.dumps({**self.manifest, **settings}))

    def test_build_and_check_drift_without_rewriting(self):
        bundle = quick_action.build(self.project)
        self.assertEqual(bundle, self.contents.parent)
        info = plistlib.loads((self.contents / 'Info.plist').read_bytes())
        service, = info['NSServices']
        self.assertEqual(service['NSMenuItem']['default'], self.name)
        self.assertEqual(service['NSSendFileTypes'], ['public.text'])
        self.assertEqual(service['NSRequiredContext']['NSApplicationIdentifier'], 'com.apple.finder')
        document = plistlib.loads((self.contents / 'document.wflow').read_bytes())
        meta = document['workflowMetaData']
        self.assertEqual(meta['serviceInputTypeIdentifier'], 'com.apple.Automator.fileSystemObject')
        self.assertEqual(meta['customImageFileData'], self.icon.read_bytes())
        action = document['actions'][0]['action']
        self.assertEqual(len({action[key] for key in ('InputUUID', 'OutputUUID', 'UUID')}), 3)
        for filename in ('Info.plist', 'document.wflow', 'QuickLook/Thumbnail.png'):
            path = self.contents / filename
            expected = path.read_bytes()
            path.write_bytes(b'stale')
            with self.assertRaisesRegex(ValueError, 'stale'):
                quick_action.build(self.project, verify=True)
            self.assertEqual(path.read_bytes(), b'stale')
            quick_action.build(self.project)
            self.assertEqual(path.read_bytes(), expected)
        quick_action.build(self.project, verify=True)

    def test_executable_and_interpreter_preserve_argv_and_exit_status(self):
        helper = self.resources / 'next $(false).txt'
        helper.touch()
        files = ['one two', "it's $1", 'a\nb', '*', '-x']
        for command, prefix in [([self.worker.name], []),
                                (['/bin/sh', self.worker.name, helper.name], [str(helper)])]:
            with self.subTest(command=command):
                self.configure(command=command, inputType='com.apple.Automator.fileSystemObject.PDF')
                quick_action.build(self.project)
                doc = plistlib.loads((self.contents / 'document.wflow').read_bytes())
                self.assertEqual(doc['workflowMetaData']['inputTypeIdentifier'],
                                 'com.apple.Automator.fileSystemObject.PDF')
                params = doc['actions'][0]['action']['ActionParameters']
                self.assertEqual(params['inputMethod'], 1)
                result = subprocess.run([params['shell'], '-c', params['COMMAND_STRING'], 'test', *files],
                                        env=dict(os.environ, HOME=str(self.root)), capture_output=True)
                self.assertEqual(result.returncode, 7, result.stderr)
                self.assertEqual(result.stdout.decode().split('\0'), [*prefix, *files, ''])

    def test_bad_manifest_or_missing_resources_fail_before_writing(self):
        for settings in [dict(version='latest'), dict(name='../outside'), dict(fileTypes=[]),
                         dict(command='echo'), dict(command=['../worker']), dict(command=['missing']),
                         dict(command=['/bin/sh', '/outside']), dict(inputTypes='typo')]:
            with self.subTest(settings=settings), self.assertRaises(ValueError):
                self.configure(**settings)
                quick_action.build(self.project)
        self.configure()
        self.icon.write_bytes(b'not a PNG')
        with self.assertRaisesRegex(ValueError, 'PNG'):
            quick_action.build(self.project)
        self.worker.chmod(0o644)
        with self.assertRaisesRegex(ValueError, 'executable'):
            quick_action.build(self.project)
        self.assertFalse((self.contents / 'Info.plist').exists())

    def test_install_requires_verified_files_and_run_forwards_automator_options(self):
        home = self.root / 'temporary home'
        target = home / 'Library/Services' / self.contents.parent.name
        with patch.object(Path, 'cwd', return_value=self.project), patch.object(Path, 'home', return_value=home), \
             patch.object(sys, 'argv', ['builder', '--run', '-i', 'input file']), \
             patch.object(subprocess, 'run') as run:
            with self.assertRaisesRegex(ValueError, 'stale'):
                quick_action.main()
            run.assert_not_called()
            quick_action.build(self.project)
            with patch.object(Path, 'touch'):
                quick_action.main()
            calls = [call.args[0] for call in run.call_args_list]
            self.assertEqual(calls[-3], ['/usr/bin/ditto', '--noextattr', self.contents.parent, target])
            self.assertIn('NSUpdateDynamicServices', calls[-2][-1])
            self.assertEqual(calls[-1], ['/usr/bin/automator', '-i', 'input file', target])
