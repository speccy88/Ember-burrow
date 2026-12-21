"""Build the Emberburrow sound effects bank. See README.md for credits."""
from collections import defaultdict
from pathlib import Path
import json, math, subprocess

import numpy as np
import scipy.signal as sig
import soundfile as sf

SAMPLE = 44100
OUT = Path('mix')
OUT.mkdir(exist_ok=True)
LUT = defaultdict(list)
samples = []
pad = np.zeros(round(.087*SAMPLE))
position = 0

def frames(t):
    return round(t*SAMPLE)

def clip(name, source, start=0, length=0, loop=0, versions=None):
    global position
    for i,path in enumerate(sorted(Path('fx').glob(f'*_{source}_*.ogg')),1):
        if versions and i not in versions:
            continue
        data,rate = sf.read(path,always_2d=True)
        x = data.mean(axis=1)
        if rate!=SAMPLE:
            g = math.gcd(SAMPLE,rate)
            x = sig.resample_poly(x,SAMPLE//g,rate//g)
        x = x[frames(start):]
        if length:
            x = x[:frames(length)]
        x = sig.sosfilt(sig.butter(2,53,'highpass',fs=SAMPLE,output='sos'),x)
        if loop:
            # Connect the last second to the portion just before the loop.
            n = frames(loop)
            balance = np.linspace(0,math.pi/2,n)
            x[-n:] = np.cos(balance)*x[-n:]+np.sin(balance)*x[:n]
            x = x[n:]
        else:
            # Preserve attacks, but drop recording pre-roll and trailing silence.
            u = np.abs(x)/np.abs(x).max()
            lead = max(0, np.flatnonzero(u>.05)[0]-frames(.009))
            end = min(len(u),np.flatnonzero(u>.006)[-1]+frames(.085))
            x = x[lead:end]
            attack = min(frames(.0003 if not start else .01),len(x)//4)
            release = min(frames(.09 if length else .032),len(x)//5)
            x[:attack] *= np.linspace(0,1,attack)
            x[-release:] *= np.cos(np.linspace(0,math.pi/2,release))**2
        # Match energy during a footfall rather than averaging the quiet tail.
        window = frames(.115)
        total = np.cumsum(x*x)
        level = math.sqrt(np.max(total[window:]-total[:-window])/window)
        x *= min(.78/np.abs(x).max(), .135/level)
        samples.extend([pad,x])
        position += len(pad)
        LUT[name].append([position,len(x)])
        position += len(x)
    assert LUT[name],source

for terrain,surface in zip(['grass','dirt','wood','stone','metal'],['Grass','Dirt','Wood','Concrete','Metal']):
    clip(terrain,'Shoe'+surface+'Walk')
for cue,source in {
    'tap':'WoodBack','accept':'WoodConfirm','open':'WoodOpen','close':'WoodClose',
    'door':'FrontDoorOpen','shut':'FrontDoorClose','coffer':'DrawerOpen',
    'barrel':'LargeWoodDrop','coin':'CoinDrop','gem':'CeramicSmallImpact','flask':'GlassBottleDrop',
    'gear':'MovementWithGear','cloth':'ClothingMovement','pack':'ToolBagDrop',
    'sheep':'Sheep','blade':'Sword','parry':'SwordClash','draw':'SwordScrape',
    'hit':'PunchRegular','iron':'MetalHitSurface','drop':'MetalObjDrop',
    'spell':'MagicSpell','smith':'HammerAnvil','birds':'ForestBirds'
}.items():
    clip(cue,source)
clip('lever','LeverPull',versions=[4,5,6])
clip('key','DoorUnlockKey',versions=[1])
clip('woodhit','WoodCutAxe',6.295,1.02)
clip('coins','CoinsUI',.89,.65)
clip('stream','CreekInWoods',4,15,1)
clip('wind','FlagFlapping',.5,10,1.2)
clip('chimes','WindChimes',6,12,1.2,versions=[1])
samples.append(pad)
track = np.concatenate(samples)
info = dict(hz=SAMPLE,length=len(track),cues=LUT)
(OUT/'foley.json').write_text(json.dumps(info,indent=2)+'\n')
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SAMPLE),'-ac','1','-i','pipe:0',
                '-codec:a','libmp3lame','-q:a','2','-id3v2_version','3',
                '-metadata','title=Valbois – Foley • Oculus Audio Pack 01 (CC BY 4.0)',
                '-metadata','artist=Oculus VR, LLC / Emberburrow',str(OUT/'foley.mp3')],
               input=track.astype('<f4').tobytes(),check=True)
print('Cues',len(LUT),'sounds',sum(map(len,LUT.values())), 'seconds',len(track)/SAMPLE)
print({k:round(v[0][0]/SAMPLE,2) for k,v in LUT.items()})
