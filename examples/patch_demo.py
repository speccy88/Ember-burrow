"""Illustrative WAT roundtrip and guarded edit, not an Emberburrow patch."""
from pathlib import Path
import subprocess
root = Path(__file__).resolve().parent
out = root/"out"
out.mkdir(exist_ok=True)
def run(*args):
    subprocess.run(args, check=True)
run("wat2wasm",root/"simple.wat","-o",out/"original.wasm")
run("wasm2wat",out/"original.wasm","-o",out/"original.wat")
wat=(out/"original.wat").read_text()
assert wat.count("i32.const 7") == 1
(out/"patched.wat").write_text(wat.replace("i32.const 7","i32.const 12"))
run("wat2wasm",out/"patched.wat","-o",out/"patched.wasm")
