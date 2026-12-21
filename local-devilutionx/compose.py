#!/usr/bin/env python3
"""Original Emberburrow score. SPDX-License-Identifier: CC0-1.0

Run 'python3 compose.py' with Python 3.10+, NumPy, SciPy, and ffmpeg with
libmp3lame on PATH. Optionally supply track names, e.g. 'python3 compose.py town'.
All instruments are synthesized here. No samples or external music files.
"""
from functools import lru_cache
from pathlib import Path
import math
import subprocess
import sys
import numpy as np
from scipy import signal

SR = 48000
PI2 = math.tau
HERE = Path(__file__).resolve().parent
TRACKS = {'dungeon': (32, 6, .400, 3201), 'town': (32, 6, .375, 4401), 'boss': (40, 8, .240, 5201)}
# The beat unit is an eighth note.
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7,
        'G#': 8, 'A': 9, 'Bb': 10, 'B': 11}
def pitch(n):
    return 12 * (int(n[-1]) + 1) + NOTE[n[:-1]]

def env(x, a, b):
    z = np.clip((x-a)/(b-a), 0., 1.)
    return z*z*(3.-2.*z)

def noise(n, low, high, rng):
    coeff = signal.butter(2, [low,high], fs=SR, btype='bandpass', output='sos')
    r = signal.sosfilt(coeff,rng.standard_normal(n)).astype('f')
    return r/(np.std(r)+1.e-7)

def decaying_harmonic(t, phase, level, rate):
    return level * np.sin(phase) * np.exp(-rate*t)

@lru_cache(maxsize=220)
def voice(instr, num, gate, variation):
    """Monaural notes. Small variations change pick position, tuning, attack and phase."""
    rng = np.random.default_rng(12301 + num*173 + variation*1523 + ord(instr[0]))
    rand = rng.uniform
    hz = 440 * 2**((num-69 + rand(-.027,.027))/12)
    sec = gate + {'bow': .59, 'reed': .17, 'bell': .71, 'lute': .13, 'bass': .21}.get(instr,.32)
    t = np.arange(round(SR*sec),dtype='f')/SR
    x = np.zeros_like(t)
    phase = PI2 * hz * t
    if instr in ('bass','lute'):
        bass = instr=='bass'
        pluck = rand(.19,.29) if bass else rand(.12,.23)
        freq = hz * (1 + .0038*np.exp(-t*18) + .014*np.exp(-t*155))
        phi = PI2 * np.cumsum(freq, dtype='d').astype('f') / SR
        stiffness = rand(.000014,.000037)
        for k in range(1, min(28, 1+int(9500/hz))):
            f = k * hz
            body = (1. + 1.10*np.exp(-((f-210)/66)**2) + .7*np.exp(-((f-425)/122)**2)
                    + .44*np.exp(-((f-1110)/310)**2))
            spatial = math.sin(3.1416*pluck*k) * math.cos(k*.087)
            volume = spatial * body / k**(1.35 if bass else 1.17)
            damping = (1.22 if bass else 1.56) + (f/1620)**1.38 * 2.4 + k*.22
            x += decaying_harmonic(t,k*phi*math.sqrt(1+stiffness*k*k)+rand(-.26,.26),volume,damping)
        x *= env(t,0,rand(.003,.006)) * env(t,sec,gate)
        # Pressure transient, soundboard and a faint second string.
        x += .11*np.sin(PI2*rand(93,110)*t)*np.exp(-32*t)*env(t,0,.0025)
        x += .049*noise(len(t),650,4350,rng)*np.exp(-134*t)*env(t,0,.00065)
        if not bass:
            x += .141*np.sin(phi*1.0045-.31)*np.exp(-2.26*t)*env(t,.005,.015)*env(t,sec,gate)
    elif instr=='bell':
        for h,v,k in [(1,1,1.8),(2,.39,3.4),(2.995,.17,5.0),(4.12,.18,4.7),(5.39,.06,8.0)]:
            x += decaying_harmonic(t,h*phase+rand(0,6),v,k)
        x *= env(t,0,.004)*env(t,sec,gate)
    elif instr=='reed':
        # Windway noise, lip scoop, delayed vibrato and softly rounded key releases.
        lfo = np.sin(PI2*rand(4.65,5.39)*t + rand(0,6)) * env(t,.10,.54)
        freq = hz * (1 - .017*np.exp(-40*t) + .0029*lfo - .004*env(t,gate-.023,sec))
        phi = PI2 * np.cumsum(freq,dtype='d').astype('f') / SR
        x = (np.sin(phi) + .201*np.sin(phi*2+.08) + .092*np.sin(phi*3-.76)
             + .061*np.sin(phi*4+1.32)*np.exp(-t*4) + .019*np.sin(phi*5+.34))
        x += noise(len(t),800,3300,rng)*(.024+.11*np.exp(-t*40))
        x *= env(t,0,min(.082,gate*.39))*env(t,sec,gate)*(.91 + .05*lfo + .05*np.cos(8*t))
    elif instr=='bow':
        # A small section of players with independent bow phase and pitch drift.
        for shift in [-.006,-.002,.003,.006]:
            lfo = np.sin(PI2*t*rand(4.05,5.4)+rand(0,6))
            freq = hz * (1 + shift + .003*lfo + rand(-.002,.002)*np.cos(PI2*t*.93+1.5))
            phi = PI2 * np.cumsum(freq,dtype='d').astype('f') / SR + rand(0,6)
            for k in range(1, min(14, int(5800/hz))):
                formant = (1+1.23*math.exp(-((hz*k-581)/220)**2))
                x += np.sin(k*phi+rand(-.13,.13))*formant / (k**1.25)
        x *= env(t,0,min(.46,gate*.47))*env(t,sec,gate)*(.94+.06*np.sin(5*t+rand(0,6)))
    elif instr in ('frame','drum'):
        f = (102 if instr=='frame' else 71)*rand(.973,1.034)
        p = PI2*(f*t + .81*(1.-np.exp(-62*t)))
        for k, a, r in [(1.,1.,10),(1.53,.32,17),(2.08,.17,22),(2.86,.16,28),(3.84,.06,41)]:
            x += decaying_harmonic(t,p*k,a,r)
        x += noise(len(t),170,1900,rng)*.28*np.exp(-37*t)
        x *= env(t,0,.0013)*env(t,sec,sec-.08)
    elif instr=='shaker':
        x = noise(len(t),4500,11600,rng)
        x *= env(t,0,.015)*np.exp(-t*26)*env(t,.19,.13)
    elif instr=='tap':
        for k, r, v in [(597,39,.52),(758,42,.27),(1121,63,.32),(1370,51,.14)]:
            x += decaying_harmonic(t,PI2*k*t*rand(.993,1.007),v,r)
        x += noise(len(t),600,4300,rng)*np.exp(-75*t)*.87
        x *= env(t,0,.001)
    # Calibrate the loudest 100 ms of each voice for predictable orchestration.
    window = min(len(x), int(SR*.10))
    power = np.r_[0,np.cumsum(x*x,dtype='d')]
    x *= .18/np.sqrt(np.max(power[window:]-power[:-window])/window)
    return x.astype('f')

# Each voicing gives bass followed by 5 lute strings, lowest to highest.
CHORDS = {k:list(map(pitch,v.split())) for k,v in {
    'Dm': 'D2 D3 A3 D4 F4 A4', 'Dm9':'D2 D3 A3 E4 F4 A4',
    'Df':'F2 F3 A3 D4 F4 A4','Bb':'Bb1 F3 Bb3 D4 F4 Bb4',
    'F': 'F2 F3 A3 C4 F4 A4','Fc':'C2 F3 A3 C4 F4 A4',
    'C': 'C2 E3 G3 C4 E4 G4','Ce':'E2 E3 G3 C4 E4 G4',
    'Gm':'G2 G3 Bb3 D4 G4 Bb4', 'G':'G2 G3 B3 D4 G4 B4',
    'Gd':'D2 G3 B3 D4 G4 B4', 'A':'A1 E3 A3 C#4 E4 A4',
    'A7':'A1 G3 A3 C#4 E4 A4', 'As':'A1 E3 A3 D4 E4 A4',
    'Am':'A1 E3 A3 C4 E4 A4','Am7':'A1 G3 A3 C4 E4 A4',
    'Em':'E2 E3 B3 E4 G4 B4','Em9':'E2 E3 B3 F#4 G4 B4',
    'D': 'D2 D3 A3 D4 F#4 A4','Ds':'D2 D3 A3 D4 G4 A4',
    'Df#':'F#2 F#3 A3 D4 F#4 A4','D7':'D2 F#3 A3 C4 D4 A4',
    'Bm':'B1 F#3 B3 D4 F#4 B4','B7':'B1 A3 B3 Eb4 F#4 B4',
    'E':'E2 E3 G#3 B3 E4 G#4','C9':'C2 E3 G3 D4 E4 G4'
}.items()}

class Track:
    def __init__(self, name):
        self.name = name
        self.bars, self.beats, self.dt, seed = TRACKS[name]
        self.rng = np.random.default_rng(seed)
        self.n = round(self.bars*self.beats*self.dt*SR)
        self.mix = np.zeros((2,self.n), dtype='f')
        self.room = np.zeros(self.n, dtype='f')

    def add(self,instr,beat,note,vol,length,pan=0,wet=.27):
        rng = self.rng
        i = round(SR*(beat*self.dt+rng.normal(0,.006))) % self.n
        limit = (.46 if instr in ['drum','frame','tap','shaker'] else length*self.dt)
        x = voice(instr,note,round(limit,3),rng.integers(2 if instr=='bow' else 3).item())
        gain = vol*rng.uniform(.938,1.061)
        pan = np.clip(pan+rng.normal(0,.036),-.98,.98)
        l = gain*math.sqrt(.5-.5*pan)
        r = gain*math.sqrt(.5+.5*pan)
        p = min(len(x),self.n-i)
        for pos,z in ((i,x[:p]),(0,x[p:])):
            if not len(z): continue
            self.mix[0,pos:pos+len(z)] += l*z
            self.mix[1,pos:pos+len(z)] += r*z
            self.room[pos:pos+len(z)] += gain*wet*z

    def phrase(self,bar,notes,inst='reed',vol=.67,pan=.12):
        at=0
        for word in notes.split():
            token,sep,l = word.partition('/')
            d = float(l or 1)
            if token!='-':
                length = max(d-.14, d*.87) if inst=='reed' else d+.40
                self.add(inst,bar*self.beats+at,pitch(token),vol*(.79 if d<1 else 1),length,pan,.48)
            at += d
        assert at<=self.beats, (bar,notes,at)

    def chord(self,t,chord,picking,level=.75):
        for at,s in enumerate(picking):
            if s=='-': continue
            # A little rubato and an occasional pair of rolled strings.
            length = 2.51 if at<self.beats-2 else self.beats-at+.066
            pos = t+at
            if self.name=='town' and at%2==1: pos+=.095
            self.add('lute',pos,chord[int(s)],level*(.92 if at%3 else 1.09),length,-.3+int(s)*.035)
            if self.rng.random()<.20 and at!=self.beats-1:
                self.add('lute',pos+.10,chord[1+(int(s)+1)%5],level*.43,length-.13,.23)

    def pads(self,t,chord,level,hold=None):
        for i,pan in [(1,-.30),(2,.36),(3,-.06)]:
            self.add('bow',t+i*.03,chord[i]-(12 if i==1 else 0),level*(1.13 if i==1 else .88),hold or self.beats-.43,pan,.43)

    def hit(self,t,name,volume):
        self.add(name,t,45,volume,.3,{'drum':0,'frame':-.15,'tap':.25,'shaker':.43}[name],.15)

    def mixdown(self):
        # Circular room convolution wraps the entire decay onto the first bars.
        rng = self.rng
        rt = {'town':1.7,'dungeon':3.6,'boss':2.51}[self.name]
        for channel in range(2):
            t = np.arange(int(rt*SR),dtype='f')/SR
            ir = (noise(len(t),215,4600,rng)*np.exp(-t*8.35/rt)+noise(len(t),150,1400,rng)*np.exp(-t*6.64/rt))
            ir *= env(t,.017,.055)
            ir *= .68/np.linalg.norm(ir)
            for time,amp in [(.022,.37),(.044,-.24),(.071,.18),(.11,.126)]:
                ir[int((time+rng.uniform(-.003,.003))*SR)] += amp
            ir[int((self.dt*1.5+channel*.017)*SR)]+=.18
            tail = signal.oaconvolve(self.room,ir)
            self.mix[channel]+=tail[:self.n]
            self.mix[channel,:len(tail)-self.n]+=tail[self.n:]
            filt = signal.butter(2,36,fs=SR,btype='highpass',output='sos')
            self.mix[channel] = signal.sosfilt(filt,np.r_[self.mix[channel,-SR:],self.mix[channel]])[SR:]
        # Gentle peak rounding and constant stereo loudness across all three cues.
        mix = self.mix
        mix *= .135/np.sqrt(np.mean(mix**2))
        mix = .865*np.tanh(mix/.865)
        # Place the codec boundary at a quiet zero crossing just before beat one.
        region = mix[:,-2400:-780]
        energy = np.sum(region**2 + 2*np.gradient(region,axis=1)**2,axis=0)
        mix = np.roll(mix,2400-int(energy.argmin()),axis=1)
        print(self.name, self.n/SR, 'sec, peak',np.max(abs(mix)), 'rms',np.sqrt(np.mean(mix**2)),flush=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
                        '-c:a','libmp3lame','-b:a','160k','-write_xing','1',
                        '-metadata','title=Emberburrow – '+self.name.capitalize(),'-metadata','license=CC0 1.0',
                        str(HERE/(self.name+'.mp3'))],input=mix.T.astype('<f').tobytes(),check=True)

def dungeon(a):
    # D minor, pivot to the relative major, then an extended dominant into the loop.
    changes = ('Dm9 Dm Bb A Dm C Gm As '
               'Dm Fc Bb A Gm Df A7 Dm '
               'F C Dm Am Bb F Gm A '
               'Dm C Bb G Df Gm As A7').split()
    theme = [
        '', '', '-/4 D5 E5', 'E5/2 C#5 A4/2 -',
        'D5/2 A4 F4 A4 C5', 'E5/2 D5 C5/2 -', 'Bb4/1.5 A4/.5 G4 D5/2 C5','A4/3 -/2 A4',
        'F5/2 E5 D5/2 A4','C5/2 A4 F4/2 -','D5/2 C5 Bb4/1.5 C5/.5 D5','C#5/4 - E5',
        'G5/2 F5 D5 C5 Bb4','A4/2 D5 F5/2 -','E5/1.5 D5/.5 C#5 E5 A4 C#5','D5/4 -/2',
        '','-/4 G4 C5','F5/2 E5 D5/2 C5','E5/2 C5 A4/2 -',
        'Bb4 D5 F5 Bb5/1.5 A5/.5 F5','A5/2 G5 F5/2 -','D5 C5 Bb4 G4 Bb4 D5','C#5/3 E5/2 -',
        'A5/2 G5 F5/2 D5','E5/2 C5 G4/2 A4','Bb4/1.5 D5/.5 F5 D5/2 C5','B4/3 -/2 G4',
        'A4/2 D5 F5/2 D5','G5/2 F5 D5 Bb4 G4','A4/3 D5/2 E5','C#5/2 A4 -/3'
    ]
    for i,symbol in enumerate(changes):
        c=CHORDS[symbol]
        t=6*i
        a.phrase(i,theme[i],vol=.62)
        a.chord(t,c,['124532','134253','125432','1432-4','123524','124352','132452','12-34-'][i%8],.81)
        a.add('bass',t,c[0],1.02,4.8,-.026,.23)
        if i%4!=3:
            a.add('bass',t+3.1 if i%2 else t+3,c[2]-12,.55,2.74,.08)
        if i in (0,2,5,7,12,15,16,17,19,23,30):
            a.add('bell',t+3,c[4]+12,.29,2.9,.38,.60)
            a.add('bell',t+4.5,c[3]+12,.22,2.3,.44,.51)
        if i not in (1,2,16,17):
            a.pads(t,c,.132 if i<8 else .185 if i<24 else .208)
        if 4<=i<=14 or 19<=i<31:
            a.hit(t,'drum',.75)
            a.hit(t+3,'frame',.51)
            if i%2 or i>=20:
                a.hit(t+5,'frame',.29)
                a.hit(t+2.5,'tap',.105)
            if i>=8:
                for q in [1,2,4,5]:
                    a.hit(t+q+.014,'shaker',.067 if q%3==1 else .083)
        elif i in (0,15,16,31): a.hit(t,'drum',.42)

def town(a):
    # G major, a three-beat dance with alternating recorder and plucked answers.
    changes=('G Df# Em D C Gd Am7 D7 '
             'G Bm C D Em C D7 G '
             'Em Bm C G Am Em C D '
             'G Df# Em Bm C Gd D7 G').split()
    theme=[
        'B4 D5 G5/2 F#5 E5','D5/2 A4/2 -/2','G4 B4 E5/1.5 D5/.5 B4 G4','A4/3 - A4 B4',
        'C5 E5 G5/2 E5 C5','B4 D5 B4/2 G4/2','A4/2 C5 E5/2 D5','C5 A4 F#4/2 - D5',
        'G5/2 A5 G5 F#5 E5','F#5/2 D5/2 - B4','C5/2 E5 D5 C5 B4','A4/2 F#4/2 - D5',
        'E5/2 G5 F#5 E5 D5','C5/2 E5 G5/2 E5','D5/1.5 C5/.5 A4 B4 C5 A4','G4/4 -/2',
        '','-/4 F#4 B4','E5/2 D5 C5/2 B4','D5/2 B4 G4/2 -',
        'C5/2 E5 G5 A5 G5','B5/2 G5 E5/2 D5','E5 G5 E5/2 C5/2','A4/2 -/2 A4 D5',
        'B4 D5 G5/2 F#5 E5','D5/2 A4/2 - D5','E5/2 G5 A5 G5 E5','F#5/2 D5/2 - B4',
        'C5 E5 G5/2 E5 C5','B4 D5 G5/2 B4/2','A4 D5 C5 B4 A4 F#4','G4/3 -/3'
    ]
    for i,symbol in enumerate(changes):
        c=CHORDS[symbol]
        t=6*i
        a.phrase(i,theme[i],vol=.605)
        a.chord(t,c,['123524','154-32','123424','142-53','123452','132-54','134523','1-423-'][i%8],.735)
        a.add('bass',t,c[0],.89,3.22,0)
        a.add('bass',t+4,c[2]-12,.512,1.83,.05)
        if i%4==1 or i in (15,16,17,31):
            for q,k in [(2,3),(3,4),(4,5),(5,2)]:
                a.add('bell',t+q,c[k]+12,.33 if q%2==0 else .21,1.33,.25,.38)
        if 7<i<15 or 17<i<31:
            a.pads(t,c,.148)
        if i%4!=3:
            a.add('lute',t+2.04,c[2],.29,1.21,.26)
            a.add('lute',t+4.04,c[3],.29,1.21,.26)
        if (3<i<15 or 19<i<31):
            a.hit(t,'frame',.52)
            a.hit(t+2.042,'tap',.155)
            a.hit(t+4.042,'tap',.113)
            for q in [1,3,5]:
                a.hit(t+q+.091,'shaker',.086)
        if i in [0,8,16,24]: a.hit(t,'drum',.45)

def boss(a):
    # E minor, 4/4. The first phrase returns above a new bass line.
    changes=('Em Em D Bm C Am B7 B7 '
             'Em D C G Am Em B7 Em '
             'C D Em D C Am Bm B7 '
             'G D Em Bm C G Am B7 '
             'Em D C Bm Am C B7 B7').split()
    theme = [
        '', '-/5 B4 E5 F#5','A5/2 F#5/2 D5/3 A4','B4/4 -/4',
        'E5/2 G5/2 E5 D5 C5 B4','C5/3 B4 A4/2 E4/2','F#4/2 B4/2 Eb5/2 F#5/2','B4/4 -/4',
        'B4 E5 G5/2 B5/2 A5 G5','F#5/3 E5 D5/2 A4/2','G4 C5 E5/2 G5/2 F#5 E5','D5/3 B4 G4/2 -/2',
        'A4 C5 E5/2 A5/2 G5 F#5','E5/3 D5 B4/2 G4/2','F#4 B4 Eb5/2 F#5/2 Eb5 B4','E5/5 -/3',
        '','-/6 A4 D5','G5/3 F#5 E5/2 B4/2','A4/4 -/2 A4 B4',
        'C5/3 D5 E5/2 G5/2','A5/4 E5/2 C5/2','B4/3 D5 F#5/2 D5/2','Eb5/4 -/2 B4 A4',
        'G4 B4 D5/2 G5/3 F#5','A5/3 F#5 D5/2 A4/2','B4 E5 G5/2 B5/3 A5','F#5/4 -/2 B4 D5',
        'E5/2 G5/2 C6/2 B5 A5','G5/3 E5 D5/2 B4/2','C5/2 A4/2 E5/2 A5/2','F#5/4 Eb5/2 B4/2',
        'B4 E5 G5/2 B5/2 A5 G5','F#5/3 E5 D5/2 A4/2','G4 C5 E5/2 G5/2 F#5 E5','D5/3 B4 F#4/2 -/2',
        'A4 C5 E5/2 A5/2 G5 F#5','E5 G5 C6/2 B5/2 G5 E5','Eb5/2 F#5/2 A5/2 F#5/2','B4/4 -/4'
    ]
    for i,symbol in enumerate(changes):
        c=CHORDS[symbol]
        t=8*i
        a.phrase(i,theme[i],vol=.685)
        a.chord(t,c,['12321342','12532432','15341324','14-3-432',
                      '12343543','14321352','13251432','12-32-4-'][i%8],.747)
        a.add('bass',t,c[0],1.14,2.95,-.03,.21)
        a.add('bass',t+3,c[2]-12,.6,1.15,.01)
        a.add('bass',t+4,c[0],.87,2.45,-.04,.21)
        if i%2==1:
            a.add('bass',t+6,c[0]+12,.51,1.94,.02)
        if i<2 or i in (3,7,15,16,17,23,31,39):
            for q,k in [(0,3),(2,4),(3,5),(5,2)]:
                a.add('bell',t+q,c[k]+12,.355 if q%2==0 else .24,1.53,.25,.41)
        if not 16<=i<=18:
            a.pads(t,c,.207 if i>=8 else .14)
        a.hit(t,'drum',1.02)
        if i not in (16,17,18):
            a.hit(t+4,'drum',.71)
            a.hit(t+2,'frame',.59)
            a.hit(t+6,'frame',.655)
            a.hit(t+6.02,'tap',.149)
            if i%4==3:
                a.hit(t+5,'frame',.31)
                a.hit(t+7.5,'frame',.24)
            if i%2==1 or i>27:
                a.hit(t+3.5,'drum',.348)
                a.hit(t+7,'frame',.31)
            for q in [1,3,5,7]: a.hit(t+q+.034,'shaker',.094)
        elif i==18: a.hit(t+6,'frame',.48)

if __name__=='__main__':
    for title in (sys.argv[1:] or TRACKS):
        score = Track(title)
        {'dungeon':dungeon, 'town':town, 'boss':boss}[title](score)
        score.mixdown()
        voice.cache_clear()
