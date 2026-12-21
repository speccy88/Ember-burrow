"""Synthetic sprite and sound, independent of any game resources."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, math, struct, wave

out = Path(__file__).resolve().parent / "out"
out.mkdir(exist_ok=True)
sheet = Image.new("P", (128, 256), 0)
sheet.putpalette([0,0,0, 245,184,60, 85,150,175, 231,242,228] + [0]*756)
draw = ImageDraw.Draw(sheet)
for direction in range(8):
    for frame in range(4):
        x, y = frame*32+16, direction*32+16
        spread = (5,9,12,9)[frame]
        draw.ellipse((x-spread,y-6,x+spread,y+6), fill=2)
        draw.ellipse((x-4,y-7,x+4,y+7), fill=1)
        angle = direction*math.pi/4
        ex, ey = x+round(9*math.cos(angle)), y+round(9*math.sin(angle))
        draw.line((x,y,ex,ey), fill=3, width=2)
sheet.save(out/"sprite.png", transparency=0)
sheet.info["transparency"]=0
sheet.crop((0,0,128,32)).save(out/"cel.png", transparency=0)
sheet.convert("RGBA").resize((256,512),Image.Resampling.NEAREST).save(out/"hd.webp",lossless=True)
(out/"hd.json").write_text(json.dumps({"image":"hd.webp","width":64,"height":64,"frames":4,"directions":8})+"\n")
(out/"input-audio").mkdir(exist_ok=True)
with wave.open(str(out/"input-audio"/"tone.wav"),"wb") as w:
    w.setparams((2,2,44100,0,"NONE",""))
    for i in range(22050):
        v = round(8000*math.sin(2*math.pi*440*i/44100)*math.sin(math.pi*i/22050)**2)
        w.writeframesraw(struct.pack("<hh",v,v))
print(out)
