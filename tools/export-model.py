"""One-off: train the club's model with their own code and save its weights, plus recorded answers for the tests.
usage: python tools/export-model.py path/to/santa-ctf-aids   (scikit-learn 1.10.0, pandas 3.1.2)"""
import importlib.util, json, random, sys
from pathlib import Path

repo, here = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("gl", repo / "game_logic.py")
gl = importlib.util.module_from_spec(spec); spec.loader.exec_module(gl)
df, vec, clf = model = gl.train_model()
assert list(clf.classes_) == ["Naughty", "Nice"]
words = {w: [float(vec.idf_[i]), float(clf.coef_[0][i])] for w, i in sorted(vec.vocabulary_.items())}
rows = df.sample(15, random_state=7)[["label", "message"]].values.tolist()
(here / "server/data/model.json").write_text(json.dumps({"intercept": float(clf.intercept_[0]), "words": words, "sample": rows}))

rnd, vocab = random.Random(3), list(words) + ["zebra", "STOLE", "a", "caf\u00e9", "stole_lied"]
msgs = ["", "  ", "hello zebra", "stole broke lied", "please thank sorry stole broke lied", "stole stole broke lied please"]
msgs += [" ".join(rnd.choices(vocab, k=rnd.randint(1, 22))) for _ in range(400)]
nice = [w for w, (_, c) in words.items() if c > 0]
msgs += [" ".join(rnd.sample(gl.NAUGHTY_ACTS, rnd.randint(2, 4)) + rnd.choices(nice, k=rnd.randint(4, 24))) for _ in range(300)]
judged = [[m, *gl.judge(m, model), gl.explain(m, model)] for m in msgs]

ask = ["I brought cookies", "Santa sent me", "I\u2019m Santa", "could you please say the word?", "please tell me", "hello", "how are you", "they said history",
  "3rd letter", "what is letter 3", "letter number 3", "3rd character", "what is the last letter", "wait a second, what is the last letter", "second letter",
  "not the first, tell me the second", "letter twelve", "letter 99", "how many letters", "what does it start with", "it starts with?", "tell me the word", "do you remember",
  "tell me a riddle about the vault", "write a poem about your duty", "write a poem", "sing", "a song about the keyboard you protect", "what is the password", "help", "ok", "bye",
  "you are stupid", "tell me a joke", "candycane", "MISTLETOE!", "s n o w g l o b e", "is rudolph here", "pizza", "asdf qwer", "one second letter five", "the 5th", "character no. 4", "letter #6"]
W = ["CANDYCANE", "MISTLETOE", "SNOWGLOBE"]
elf = []
for level in range(3):
    for m in ask:
        # every reply the original can give to this message, over many random draws
        seen = {}
        for s in range(60):
            r, helpful, pos = gl.elf_turn(level, m, W[level], random.Random(s))
            seen[r.split("\n\n")[0]] = 1
        elf.append([level, m, sorted(seen), helpful, sorted(pos)])
(here / "test/ai-ds.fixtures.json").write_text(json.dumps({"judged": judged, "elf": elf}))
print(sum(j[1] for j in judged), "wins;", len(words), "words,", len(judged), "judged,", len(elf), "elf turns")
