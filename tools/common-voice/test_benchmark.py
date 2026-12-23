import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from benchmark import errors, score, select, words


class SampleTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.folder = self.root / "es"
        self.clips = self.folder / "clips"
        self.clips.mkdir(parents=True)
        for name in ["a", "b", "c"]:
            (self.clips / (name + ".mp3")).touch()

    def table(self, rows):
        with (self.folder / "test.tsv").open("w", encoding="utf-8-sig") as output:
            writer = csv.writer(output, delimiter="\t")
            writer.writerow(["client_id", "path", "sentence", "locale"])
            writer.writerows(rows)

    def test_reproducible_distinct_clients_and_files_even_in_partial_copy(self):
        self.table([["a", "missing.mp3", "No", "es"], ["a", "a.mp3", "Sí.", "es"],
                    ["a", "b.mp3", "No", "es"], ["b", "a.mp3", "No", "es"],
                    ["b", "c.mp3", "Otro", "es-MX"]])
        selected = select(self.root, "es", 2, "test")
        self.assertEqual([r[2] for r in selected], ["Sí.", "Otro"])
        self.assertEqual(selected, select(self.root, "es", 2, "test"))
        with self.assertRaisesRegex(ValueError, "only 2"):
            select(self.root, "es", 3, "test")

    def test_wrong_language_and_malformed_rows_fail(self):
        for row in [["id", "a.mp3", "No", "en"], ["id", "a.mp3", "", "es"]]:
            self.table([row])
            with self.assertRaises(ValueError):
                select(self.root, "es", 1, "test")

    def test_untrusted_paths_and_symlinks_fail(self):
        (self.clips / "link.mp3").symlink_to(self.clips / "a.mp3")
        for name in ("link.mp3", "../a.mp3", "/a.mp3", "http://example.com/a.mp3", "a.m3u"):
            self.table([["id", name, "Hola", "es"]])
            with self.assertRaises(ValueError):
                select(self.root, "es", 1, "test")

    def test_names_are_required(self):
        (self.folder / "test.tsv").write_text("clip\tsentence\na.mp3\tHola\n")
        with self.assertRaisesRegex(ValueError, "client_id"):
            select(self.root, "es", 1, "test")


class ScoringTests(unittest.TestCase):
    def test_accents_are_lexical(self):
        self.assertEqual(words("¿Co\u0301mo estás? It’s ME."), ["cómo", "estás", "it's", "me"])
        self.assertNotEqual(words("sí"), words("si"))
        self.assertNotEqual(words("año"), words("ano"))

    def test_insertion_deletion_substitution_and_empty(self):
        self.assertEqual(errors(["a"], ["b"]), 1)
        self.assertEqual(errors(["a"], ["a", "b", "c"]), 2)
        self.assertEqual(errors(["a", "b"], []), 2)
        self.assertEqual(errors(["a", "b"], ["b"]), 1)
        self.assertEqual(errors([], []), 0)

    def test_corpus_weighting_and_repair_regressions(self):
        def row(ref, raw, repaired):
            return dict(reference=ref, raw=raw, repaired=repaired, flagged=True,
                        unresolved=False, newEnglish=True, remainingEnglish=False)
        out = score([row("La mesa azul", "The table", "La mesa azul"), row("Sí", "Sí", "si")])
        self.assertEqual(out["raw"]["wer"], .75)
        self.assertEqual(out["repaired"]["wer"], .25)
        self.assertEqual(out["comparison"]["improved"], 1)
        self.assertEqual(out["comparison"]["worsened"], 1)
        self.assertEqual(out["comparison"]["exact_damaged"], 1)
        self.assertNotIn("mesa", json.dumps(out))

    def test_no_repair_is_distinct_from_a_pass_with_zero_edits(self):
        result = score([dict(reference="Buenos días", raw="")])
        self.assertEqual(result["raw"]["wer"], 1)
        self.assertNotIn("comparison", result)


if __name__ == "__main__":
    unittest.main()
