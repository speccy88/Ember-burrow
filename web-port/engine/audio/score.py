"""Le fil de cuivre – part original to Emberburrow. Render with Python 3.
See README.md for sources, licensing and reproducible fetch instructions.
No game data, audio stream or existing MIDI is used as input.
"""
from collections import defaultdict
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
from math import pi, sin, cos, sqrt
import json
import random
import subprocess
import sys
import numpy as np
import scipy.signal as sig
import soundfile as sf
import pyloudnorm as pyln

SR = 44100
OUT = Path('mix')
OUT.mkdir(exist_ok=True)
SAMPLE = defaultdict(lambda: defaultdict(list))
USED = set()


def key(name):
    if isinstance(name, int):
        return name
    return 12 * (1 + int(name[-1])) + dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)[name[0]] + (
        int('s' in name or '#' in name) - int('b' in name))


def index():
    for p in sorted(Path('guitar').glob('*/samples/*.flac')):
        SAMPLE['nylon'][key(p.stem)].append(p)
    for p in sorted(Path('steel').glob('*.ogg')):
        SAMPLE['steel'][key(p.stem.split('_')[-2])].append(p)
    for p in sorted(Path('orch').glob('*.wav')):
        v, k = p.stem.split('_')[:2]
        if v in ('BDrumNewhit', 'Anvil'):
            SAMPLE['drum' if v[0] == 'B' else 'hammer'][36].append(p)
        else:
            # VSCO's harp is labelled in scientific pitch notation. Bowed
            # instruments and flute use C3 for middle C. Confirmed by ear/FFT.
            SAMPLE[v][key(k)+(0 if v == 'harp' else 12)].append(p)


def filt(x, cutoff, kind='lowpass', n=2):
    return sig.sosfilt(sig.butter(n,cutoff,btype=kind,fs=SR,output='sos'),x).astype('f')


@lru_cache(160)
def instrument(v, note, variant):
    roots = SAMPLE[v]
    root = min(roots, key=lambda k: abs(k-note))
    p = roots[root][variant % len(roots[root])]
    USED.add(str(p))
    a, hz = sf.read(p, always_2d=True, dtype='float32')
    a = a.mean(axis=1)
    ratio = Fraction(SR / hz * 2.0**((root-note)/12)).limit_denominator(512)
    if ratio != 1:
        a = sig.resample_poly(a, ratio.numerator,ratio.denominator).astype('f')
    peak = np.max(np.abs(a))
    lead = np.flatnonzero(np.abs(a) > .036*peak)[0]
    # Trim just silent leader, keep finger, bow and breath noises.
    long = v in ('cello','viola','violin','flute')
    start = max(0, lead-int((.105 if long else .009)*SR))
    a = filt(a[start:][:SR*8], 25 if v=='drum' else 43,'highpass')
    a = filt(a, {'steel':10500,'nylon':11800,'drum':1800,
                 'violin':7500,'hammer':6200}.get(v,13400))
    window = int(.095 * SR)
    rms = np.sqrt(np.max(np.mean(a[:len(a)//window*window].reshape(-1,window)**2,axis=1)))
    return a / (rms*.82 + abs(a).max()*.05)


class Score:
    def __init__(self, name, bpm, bars, beats=4, room=2.6, seed=22):
        self.name, self.beats, self.beat = name, beats, 60/bpm
        self.bars, self.room = bars, room
        self.rng = random.Random(seed)
        self.N = round(bars * beats * self.beat * SR)
        self.buses = np.zeros((4,self.N), dtype=np.float32)
        self.count = 0
        self.tail = 0
        self.local_seeds = np.random.default_rng(seed)

    def mix(self, i, a, pan, send, echo):
        i %= self.N
        n = min(self.N-i,len(a))
        for bus, gain in zip(self.buses,(cos((pan+1)*pi/4),sin((pan+1)*pi/4),send,echo)):
            if not gain:
                continue
            bus[i:i+n] += a[:n]*gain
            if n<len(a):
                bus[:len(a)-n] += a[n:]*gain

    def note(self, v, b, n, d, g, pan=0, send=.37, echo=0, offset=0):
        if g<=.001:
            return
        note = key(n)
        self.count += 1
        raw = instrument(v,note,self.rng.randrange(4))
        long = v in ('violin','viola','cello','flute')
        duration = d*self.beat
        tail = min(.65,.18+duration*.095) if long else min(.48,.08+duration*.32)
        a = raw[:round((duration+tail)*SR)].copy()
        if long:
            attack = min(.33,duration*.28) if v!='flute' else min(.095,duration*.22)
            g *= {'cello':.82,'viola':.68,'violin':.62,'flute':.56}[v]
            t = np.linspace(0,1,len(a),dtype='f')
            a *= .74+.28*np.sin(t*np.pi)
            offset -= min(.064,attack*.7)
        else:
            attack=.0018
            if v in ('nylon','steel','harp'):
                # Temper the upper positions without erasing their attack.
                g*=2**(-max(0,note-57)/30)
            if v=='steel':
                g*=.88
        rose = min(len(a),round(SR*attack))
        fell = min(len(a)//2,round(SR*tail))
        a[:rose] *= np.sin(np.linspace(0,pi/2,rose,dtype='f'))**2
        a[-fell:] *= np.cos(np.linspace(0,pi/2,fell,dtype='f'))**2
        a *= g*self.rng.uniform(.919,1.079)
        # Modest rubato, shared by the performers, plus independent timing.
        start = b*self.beat + .032*sin(pi*b/8)+.017*sin(pi*b/4) + self.rng.uniform(-.011,.011)
        self.mix(round(SR*(start+offset)),a,pan,send,echo)

    def finish(self):
        left,right,room,delay = self.buses
        slap = filt(delay,4800)
        for n,gain in enumerate((.58,.31,.16,.085),1):
            q = np.roll(slap,round(n*self.beat*.75*SR))
            (left if n%2==0 else right)[:] += gain*q
            room += q*(.31*gain)
        # Two decorrelated reflections, darkening with time. Fold the tail
        # into the next downbeat so spatial cues continue across each loop.
        room = filt(room,126,'highpass')
        for side, predelay in enumerate((.032,.039)):
            t = np.arange(int(SR*self.room*1.22), dtype='f')/SR
            diffuse = self.local_seeds.standard_normal(len(t), dtype='f')
            ir = (filt(diffuse,2900)+.61*filt(diffuse,9200)*np.exp(-5*t/self.room))
            ir *= np.exp(-6.91*t/self.room)*np.minimum(1, t/.075)
            ir /= np.linalg.norm(ir)
            ir = np.pad(ir,(int(predelay*SR),0))
            for lag,gain in ((.043,.25),(.081,.20),(.119,-.125),(.171,.09)):
                ir[round((lag+side*.012)*SR)] += gain
            wet = sig.oaconvolve(room,ir)
            d = self.buses[side]
            d += wet[:self.N]
            d[:len(ir)-1] += wet[self.N:]
            d[:] = filt(d,28,'highpass')
        data = self.buses[:2].T.copy()
        m = pyln.Meter(SR)
        data *= 10**((-18.8-m.integrated_loudness(data))/20)
        # Soft knee above -5 dBFS. Do not flatten sparse phrases.
        mask = abs(data)>.56
        data[mask] = np.sign(data[mask])*(.56+.27*np.tanh((abs(data[mask])-.56)/.27))
        wav,mp3 = OUT/(self.name+'.wav'),OUT/(self.name+'.mp3')
        sf.write(wav,data,SR,subtype='PCM_24')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-codec:a','libmp3lame',
                        '-q:a','2','-write_xing','1','-metadata','artist=Emberburrow',str(mp3)],check=True)
        decoded,sr = sf.read(mp3,dtype='float32')
        assert sr == SR and abs(len(decoded)-self.N)<48
        print(self.name,round(self.N/SR,2),'s', self.count,'events',
              round(m.integrated_loudness(decoded),1),'LUFS',
              round(20*np.log10(np.max(abs(decoded))),1),'dBFS',flush=True)


# Hand-voiced chord shapes. Bass, support strings and descant.
SHAPES = {
 'd':'D2 A2 D3 F3 A3 E4', 'ds':'D2 A2 D3 G3 A3 D4', 'dd':'D2 A2 E3 F3 A3 D4',
 'df':'F2 A2 D3 F3 A3 E4', 'db':'D2 A2 B2 F3 A3 D4', 'dC':'C3 D3 F3 A3 D4 E4',
 'D':'D2 A2 D3 F#3 A3 E4', 'b':'Bb2 F3 A3 Bb3 D4 F4', 'bD':'D2 Bb2 F3 A3 Bb3 D4',
 'bF':'F2 Bb2 D3 A3 Bb3 F4', 'bE':'Bb2 F3 A3 C4 D4 E4',
 'f':'F2 C3 F3 A3 C4 E4', 'fA':'A2 F3 A3 C4 E4 F4', 'fG':'F2 C3 G3 A3 C4 G4',
 'c':'C3 G3 C4 D4 E4 G4','cG':'G2 C3 G3 C4 D4 E4','cE':'E2 C3 E3 G3 C4 D4',
 'g':'G2 D3 G3 Bb3 D4 A4', 'G':'G2 D3 G3 B3 D4 A4','Gs':'G2 D3 G3 C4 D4 G4',
 'a':'A2 E3 A3 C4 E4 G4','as':'A2 E3 G3 A3 D4 E4','A':'A2 E3 G3 A3 C#4 E4',
 'p':'Eb2 Bb2 G3 Bb3 D4 G4','pD':'D2 Bb2 Eb3 G3 Bb3 D4',
 'e':'E2 B2 E3 G3 B3 F#4', 'es':'E2 B2 F#3 A3 B3 E4','em':'E2 B2 E3 G3 D4 E4',
 'eF':'E2 C3 F3 A3 C4 E4','eC':'E2 B2 E3 G3 C4 E4',
 'B':'B2 F#3 A3 B3 D#4 F#4','Bm':'B2 F#3 B3 D4 F#4 A4',
 'Am':'A2 E3 A3 C4 E4 B4', 'F#':'F#2 C#3 F#3 A3 C#4 E4',
 'F':'F2 C3 E3 A3 C4 E4','eG':'E2 B2 E3 G3 B3 D4',
}
CHORD = {name:list(map(key,notes.split())) for name,notes in SHAPES.items()}


def phrase(s, part, bar, spec, velocity, pan=.18, send=.42, delay=.2, shift=0):
    """Note(duration in quarter notes), underscore rest. Each bar resets its count."""
    for i,segment in enumerate(spec.split('|')):
        at = (bar+i)*s.beats
        for sym in segment.split():
            tone,duration,*strength = sym.split('/')
            duration=float(duration)
            if tone!='_':
                v=velocity * (float(strength[0]) if strength else 1)
                s.note(part,at,key(tone)+shift,duration*(.92 if part in ('viola','violin','cello','flute') else 1.04),
                       v,pan,send,delay)
            at += duration


def roll(s, bar, voice, chord, length, velocity, pan, reverse=False):
    pitches = CHORD[chord]
    if reverse:
        pitches = pitches[1:][::-1]
    for j,n in enumerate(pitches):
        s.note(voice,bar*s.beats+j*.037,n,length-j*.037,velocity*(1-.055*j),pan,.44,.07)


def village():
    # At dusk. A six-note guitar question leaves room for a flute answer.
    progression = ('d dC Gs bF df cE g as '
                   'd b f cG db G b A '
                   'b c f fA g dd bE as '
                   'd dC G b df cE g A '
                   'bD Gs df cE b g ds as').split()
    s=Score('valbois',71,len(progression),room=2.62,seed=315)
    pat = ['0.123.2.', '01.243.2', '0.3.21.3','0.12.4..',
           '02.314.2','012.412.','01.2.34.','0..2....']
    for i,k in enumerate(progression):
        p=CHORD[k]
        dyn = [.86,.95,.86,1,.67][i//8]
        arpeggio = pat[(i+(2 if i>=16 else 0))%8]
        if i in (0,7,23,38):
            arpeggio=['0.1..2..','0.12....','0..3....','0.1.2...'][[0,7,23,38].index(i)]
        if i in (16,19,32,39):
            roll(s,i,'nylon',k,3.1,.45*dyn,-.25)
            arpeggio='......1.' if i!=39 else '........'
        b=i*4
        for j,shape in enumerate(arpeggio):
            if shape=='.':
                continue
            t=int(shape)
            loc=b+j*.5+.016*(j%2)
            s.note('nylon',loc,p[t],min([3.45,1.6,1.4,1.7,1.15][t],4.15-j*.5),
                   dyn*[.77,.51,.42,.34,.39][t],-.19,.31,.048)
        if i%2==0 and i not in [0,2,38]:
            s.note('harp',b+.037,p[4]+12,2.3,.18,.47,.58,.36)
        if 5<=i<38 and i not in (7,15,20,23,31,32):
            s.note('cello',b+.08,p[0],3.63,.41*dyn,.047,.49)
        if 12<=i<22 or 25<=i<32:
            s.note('viola',b+.3,p[3],3.38,.26*dyn,-.39,.52)
        if 8<=i<16 or 24<=i<32:
            s.note('pluck',b+2.5,p[1],.8,.32,.19,.32)
            if i%4==2:
                s.note('pluck',b+3,p[2],.45,.24,.18,.37)
    theme=(' _/1 A3/.5 D4/1 E4/.5 F4/.75 E4/.25 | D4/1.5 A3/.75 C4/.25 D4/1.5 |'
           ' G3/.5 D4/1 A4/1 G4/.5 D4/1 | F4/2.5 _/.5 E4/.5 D4/.5 |'
           ' A3/.5 D4/.75 E4/.25 F4/1 A4/.5 E4/1 | G4/1.5 E4/.5 C4/1.5 |'
           ' _/.5 Bb3/.5 C4/.5 D4/1.5 G3/.5 A3/.5 | A3/1.5 _/1 E4/.5 D4/.5 C#4/.5 ')
    phrase(s,'steel',0,theme,.93,.16,.34,.18)
    phrase(s,'harp',7,'_/2.5 E4/.5 D4/.5 C#4/.5 | D4/3.5',.34,-.43,.64,.31,12)
    phrase(s,'flute',8,'''D4/2 _/.5 A4/.5 C5/.5 A4/.5 | Bb4/2.25 A4/.25 F4/1.5 |
         C5/1.5 A4/1.5 G4/.5 A4/.5 | E4/2.5 | _/1 A4/1.5 D5/.5 E5/.5 F5/.5 |
         D5/1.75 B4/.75 G4/1.25 | _/.5 F4/.5 A4/.5 Bb4/1.5 A4/.5 F4/.5 | E4/2.5''',.82,.14,.54,.13)
    phrase(s,'steel',11,'_/2.5 E4/.5 G4/.5 E4/.5 | D4/2',.71,.3,.37)
    phrase(s,'nylon',15,'_/2.5 A3/.5 C#4/.5 E4/.5',.82,-.09,.31)
    phrase(s,'violin',16,'''F4/3.5 | E4/2 G4/1.5 | A4/2.5 C5/1.5 | E5/2 C5/1.5 |
         D5/2 Bb4/1.5 | A4/2 F4/1.5 | E4/1.5 D4/2 | E4/3''',.57,-.27,.55,.1)
    phrase(s,'steel',16,'''_/1 A3/.5 Bb3/.5 D4/1 A3/1 | G3/.5 C4/.5 D4/.5 E4/1 G4/1 |
         F4/1 A4/.5 G4/.5 C4/1.5 | _/2 C4/.5 A3/.5 F3/1 |
         D4/1.5 G4/.5 F4/.5 D4/1.5 | E4/2 _/.5 A3/.5 E4/.5 D4/.5 |
         C4/.5 D4/1 A3/2 | _/1.5 A3/.5 D4/.5 E4/1.25''',.71,.24,.37)
    phrase(s,'nylon',24,theme,.81,.21,.36,.09)
    phrase(s,'harp',24,theme,.31,.38,.45,.14,12)
    phrase(s,'flute',27,'_/1.5 D5/1.5 A4/.5 Bb4/.5 | A4/2.5 F4/1 | G4/1.5 E4/1.5 | D4/3',.57,-.058,.49)
    phrase(s,'steel',32,'''_/1 A3/.5 D4/1 C4/.5 A3/1 | G3/2 D4/.75 C4/.25 G3/1 |
       A3/1.5 E4/.5 F4/.5 A4/1.5 | E4/1 C4/1 G3/1.5 |
       _/1 D4/1 Bb3/.5 A3/.5 F3/1 | G3/1.5 D4/1.5 Bb3/.5 A3/.5 |
       D4/2 A3/1 | _/.5 E4/1 A3/1.25''',.76,.12,.47,.26)
    s.finish()


def mine():
    # Deeper underground the question is answered one semitone too soon.
    # The six beats of the lift divide into 3+3, then 2+2+2 on its descent.
    seq=('dd bD pD ds dd cE pD as '
         'd g bE A bD cG pD as '
         'g p bF A d df g A '
         'dd bD pD ds b g pD as').split()
    s=Score('galeries',98,len(seq),beats=6,room=3.9,seed=172)
    for i,ch in enumerate(seq):
        p=CHORD[ch]
        b=i*6
        v=[.65,.84,1.04,.68][i//8]
        pattern=['0..1..2...1.','0..1...3.2..','0..2.31.2.3.','0.1.2.1...2.',
                 '02.12.32.13.','0.21.32...1.','012.3...2.1.','0..21.......'][i%8]
        if 16<=i<24:
            pattern='0.21.31.21.3' if i%2==0 else '0.2.1.2.3.2.'
        for j,r in enumerate(pattern):
            if r!='.':
                k=int(r)
                s.note('steel',b+j*.5,p[k],(2.6 if not k else .84),v*(.94 if k==0 else .42),-.24,.45,.2)
        if i%8 not in (3,7):
            s.note('cello',b+.06,p[0],4.8,.73*v,.05,.53)
            if i>7:
                s.note('viola',b+.21,p[3],3.5,.29*v,.33,.53)
        if i in (1,5,8,10,12,14,16,17,18,19,20,22,24,30):
            s.note('drum',b,34,1.3,.44*v,-.15,.52,.09)
        if i in (3,7,11,19,23,27):
            s.note('hammer',b+3,30,.42,.17*v,.46,.8,.5)
        if i in (4,12,24):
            roll(s,i,'harp',ch,3,.28,.36)
        if 12<=i<24:
            for j in [0,3,4.5]:
                s.note('pluck',b+j,p[1 if j else 0],.55,.43*v,-.1,.34)
    phrase(s,'nylon',0,'''_/1.5 A3/.5 D4/1.5 Eb4/.5 D4/1 A3/.5 | Bb3/1.5 F3/2 |
         _/1.5 G3/1.5 Eb4/1 D4/1 Bb3/1 | A3/2 D3/2 |
         _/.5 A3/1 F4/1 E4/.5 D4/1.5 A3/1 | G3/2 E3/1 G3/2 |
         Bb3/1.5 G3/1.5 Eb3/2 | D3/2 E3/1 A2/1.5''',.92,.21,.51,.31)
    phrase(s,'viola',8,'''D4/3 A3/2 | Bb3/2.5 D4/2.5 | E4/1.5 F4/1.5 D4/2.5 | C#4/3 |
         D4/2.5 F4/2.5 | E4/3 G3/2 | Bb3/2 Eb4/1 D4/2.5 | E4/3''',.75,-.34,.62)
    phrase(s,'harp',11,'_/3 E4/.5 A4/.5 C#5/1 E5/1 | D5/3',.63,.41,.6,.33)
    phrase(s,'steel',14,'_/2 Bb3/1 G3/1 F3/.5 Eb3/.5 D3/1 | E3/2 A3/2',.83,.28,.44,.3)
    phrase(s,'nylon',16,'''D4/1 G4/1 A4/.5 G4/.5 F4/1 D4/2 | Eb4/1.5 G4/1.5 Bb3/1.5 Eb4/1.5 |
        F4/1 A4/.5 G4/.5 F4/1 D4/1.5 C4/1.5 | E4/1.5 C#4/1 A3/.5 E3/2 |
        A3/1 D4/1.5 E4/.5 F4/1 E4/.5 D4/1.5 | A3/1.5 D4/1.5 F4/1.5 E4/1 D4/.5 |
        Bb3/1.5 D4/.5 A4/1 G4/2 F4/1 | E4/1.5 C#4/2 E4/1.5''',.95,.17,.37,.19)
    phrase(s,'flute',19,'_/3 A4/1 E5/1 C#5/1 | D5/4 | A4/2 D5/3 | G4/2 A4/1 Bb4/2 | A4/3',.64,-.41,.64,.19)
    phrase(s,'harp',24,'''_/1 A3/1 D4/1 Eb4/1 D4/1 | Bb3/1.5 A3/1.5 F3/2 |
      _/1 G3/1.5 Bb3/.5 D4/2 | A3/2 | D4/2 F4/1 Bb3/2 | G3/3 D3/2 |
      _/1 Eb4/1 D4/2 Bb3/1 | A3/3''',.58,.33,.7,.38,12)
    s.finish()


def aqueducs():
    # Unequal drops from the ceiling against a three-beat rocking rhythm.
    # The original question now starts on B, two semitones higher.
    seq=('e eC G D Am eG eC B '
         'e c G D Am c Bm B '
         'Am Gs c eG F cG es B '
         'e eF c Bm a G Am B '
         'c D e Bm Am G c B '
         'e em es c Am eF Bm B').split()
    s=Score('aqueducs',78,len(seq),3,4.45,984)
    for i,ch in enumerate(seq):
        p=CHORD[ch]
        t=i*3
        dyn=[.63,.79,.93,.72,1,.64][i//8]
        pat=['0.24.3','0..231','0.142.','0.1...','0.1324','0..214','0.1.3.','0.....'][i%8]
        if i in (14,15,23,24,39):
            roll(s,i,'harp',ch,2.85,.48,-.35)
            pat='.2..3.' if i%2==0 else '......'
        for j,k in enumerate(pat):
            if k!='.':
                n=p[int(k)]
                s.note('harp' if i<13 or i>35 else 'nylon',t+j/2,n,
                       2.8 if k=='0' else 1.24,(.82 if k=='0' else .50)*dyn,-.2,.47,.17)
        if i%8 not in (1,7) and i not in (0,3,46):
            s.note('cello',t+.06,p[0],2.57,.53*dyn,-.05,.60)
        if i in (1,4,10,13,21,24,27,32,36,43):
            for j,n in enumerate([p[5]+12,p[4]+12,p[3]+12]):
                s.note('harp',t+j*.31+.75,n,1.1,(.24-j*.046)*dyn,.5,.62,.39)
        if 8<=i<23 or 31<i<41:
            for j in range(1,3):
                s.note('pluck',t+j,p[1]+(12 if j==2 and i%3 else 0),.44,(.34 if j==1 else .21)*dyn,.27,.46,.08)
            if i%4 not in (1,3):
                s.note('drum',t,34,.83,.18,-.41,.64,.05)
        if 12<i<24 or 31<i<40:
            s.note('viola',t+.04,p[3],2.61,.31*dyn,.31,.52,.0)
    theme='''_/.75 B3/.25 E4/1.25 F#4/.25 G4/.5 | F#4/.5 E4/1.5 B3/1 |
       D4/.75 G4/.25 B4/1 A4/.5 G4/.5 | F#4/1 D4/1 A3/.75 |
       _/.5 C4/.5 E4/.5 G4/.75 E4/.25 C4/.5 | B3/1 G3/1 B3/1 |
       C4/.75 E4/.25 B4/1.5 A4/.5 | F#4/.5 D#4/1 B3/1'''
    phrase(s,'nylon',0,theme,.85,.25,.42,.26)
    phrase(s,'flute',8,'''E5/2 D5/.5 B4/.5 | G4/1.25 C5/1.5 | B4/2.5 | A4/.75 F#4/.75 D4/1.2 |
       E4/1 A4/1 B4/.5 C5/.5 | G4/1 E5/1.7 | D5/1 F#4/.5 B4/1.25 | D#5/2.35''',.8,.11,.67,.22)
    phrase(s,'steel',11,'_/2 A3/.5 D4/.5 | E4/1.5 C4/.75 B3/.25 A3/.5 | G3/2',.57,-.43,.36,.24)
    phrase(s,'harp',16,'''A3/.5 E4/.5 B4/1.5 C5/.5 | A4/.5 G4/.5 D4/1 C4/1 |
       G4/1.5 E4/.5 C4/1 | _/.5 B3/.5 E4/1.5 D4/.5 | C4/1 F4/1 A4/.75 |
       G4/.75 D4/.25 E4/1 G3/1 | F#3/1 B3/1 E4/.5 F#4/.5 | D#4/2''',.72,.31,.42,.34)
    phrase(s,'violin',16,'C5/2 | D5/2.5 | E5/2 | G4/2.75 | A4/2.5 | C5/2.1 | B4/2.5 | F#4/2',.33,-.37,.69)
    phrase(s,'steel',24,'''_/1.25 B3/.75 E4/1 | F4/1.5 E4/.5 C4/1 | G3/.5 C4/1 E4/.5 G4/1 |
        F#4/1.5 D4/1.25 | E4/1 C4/.5 E4/.5 B3/1 | D4/1 B3/.5 A3/.5 G3/1 |
        _/.5 A3/.5 B3/.5 C4/.5 E4/1 | D#4/1 B3/1.25''',.72,.29,.56,.15)
    phrase(s,'flute',32,'''G4/1 C5/1 E5/1 | F#5/1.5 D5/.5 A4/1 |
        B4/2 E5/.5 G5/.5 | F#5/1.5 D5/1 | C5/2 B4/.5 C5/.5 |
        D5/2 B4/1 | G4/1 E4/1 G4/1 | F#4/1.6 B4/.8''',.74,.03,.62,.19)
    phrase(s,'nylon',35,'_/1.5 A3/.5 B3/.5 D4/.5 | E4/1.5 C4/.5 B3/.5 A3/.5 | G3/2',.74,-.3,.39,.37)
    phrase(s,'harp',40,theme,.56,.22,.57,.22,12)
    phrase(s,'cello',44,'A2/1 B2/1 C3/1 | E3/1 F3/.75 C3/1 | B2/2.7',.36,.23,.64)
    s.finish()


def geodes():
    # Picked harmonics. Echoes grow into the lead part in the large cave.
    seq=('g pD bD fA g bE pD D '
         'p f g d b Gs p D '
         'g bF p c g d p D '
         'p b g d pD ds bE D').split()
    s=Score('geodes',67,len(seq),4,5.8,2301)
    for i,ch in enumerate(seq):
        t,p=i*4,CHORD[ch]
        dyn=[.62,.8,1,.67][i//8]
        if i%8 not in (2,7):
            s.note('cello',t,p[0],3.73,.51*dyn,-.07,.66)
        if i in (0,3,7,12,15,18,23,27,31):
            s.note('harp',t+.18,p[0],3.3,.79*dyn,-.24,.47,.23)
        if i<24 and i%8 not in (0,4,7):
            s.note('viola',t+.28,p[2],3.38,.41*dyn,.18,.62)
        if i in (0,2,4,7,10,12,15,20,24,26,29):
            # Short nail attacks, a second string an octave above the first.
            pitch=p[3]+(12 if i%4 else 0)
            for d in [0,1]:
                s.note('steel',t+.28+d*.1,pitch+12*d,1.9,.42-.11*d,.51-.09*d,.74,.45)
        if 8<=i<24:
            for j,k in enumerate(['0.214.12','0.14.31.','0.2.3413','01.234.1'][i%4]):
                if k!='.':
                    s.note('nylon',t+j*.5,p[int(k)],1.58 if j else 3,
                           dyn*(.75 if j==0 else .42),-.28,.4,.19)
            if i%4 in (0,2):
                s.note('drum',t+.08,28,1.45,.25*dyn,.09,.61,.16)
        if 16<=i<24:
            for j in (1.5,3):
                s.note('pluck',t+j,p[1 if j<2 else 2],.57,.32,.34,.45,.23)
        if i in (1,5,13,16,27,31):
            for j,n in enumerate([p[1],p[3],p[4],p[3]+12]):
                s.note('harp',t+2.75+j*.195,n,1.43,.29-j*.026,-.47+j*.12,.63,.4)
    phrase(s,'harp',0,'''_/1 D4/.75 G4/.75 A4/.5 Bb4/.5 A4/.5 | G4/2.5 _/.5 Eb4/.5 D4/.5 |
        Bb3/1 D4/.5 F4/.5 A4/.75 Bb4/.25 D4/1 | C4/1.5 A3/1 F3/1 |
        D3/1.5 G3/.5 A3/.5 Bb3/1 A3/.5 | F3/.5 Bb3/1 D4/1 E4/1.5 |
        D4/1 G3/1.5 Eb3/.5 Bb3/.5 D4/.5 | F#3/1 A3/1 D4/1.75''',.80,.02,.63,.41)
    phrase(s,'flute',3,'_/2 F4/1 A4/1 | Bb4/2.5 A4/.5 G4/1 | F4/2 | G4/2.5 | F#4/2',.42,-.25,.81,.31)
    phrase(s,'viola',8,'''G3/1 Bb3/1 D4/1.5 | C4/1.5 A3/1 G3/1 |
       D4/1.5 G4/1 F4/.5 D4/1 | A3/3 | Bb3/1 F4/1.5 D4/1.5 |
       C4/2 G3/1.5 | Bb3/1 G3/1.5 Eb3/1.5 | F#3/3''',.68,.05,.62,.28)
    phrase(s,'harp',11,'_/2 D4/.5 E4/.5 F4/.5 A4/.5 | Bb4/2.5 | _/2 G4/.5 D4/.5 C4/1 | Bb3/2',.49,-.34,.68,.33,12)
    phrase(s,'steel',15,'_/2 D4/.5 F#4/.5 A4/1',.51,.32,.59,.32)
    phrase(s,'flute',16,'''G4/1 D5/1.75 C5/.25 Bb4/1 | F4/1.5 A4/.5 Bb4/1 D5/1 |
       Eb5/2 G4/1 Bb4/.5 D5/.5 | E5/1.5 D5/1 C5/1.5 |
       Bb4/2 G4/1 A4/.5 Bb4/.5 | A4/1 D4/1 F4/1.75 | G4/2.5 Bb4/.5 Eb5/1 | D5/3''',.71,.13,.62,.21)
    phrase(s,'violin',18,'G4/3.75 | G4/1.5 E4/2 | D4/3.5 | A4/1 F4/2.5 | Eb4/2 G4/1.5 | F#4/3',.37,-.46,.68,.2)
    phrase(s,'nylon',24,'''_/.5 G3/.5 Bb3/1 D4/.5 Eb4/.5 G4/1 | F4/1.5 D4/.5 Bb3/1 F3/1 |
       G3/1.5 D4/.5 G4/2 | F4/1 E4/.5 D4/.5 A3/1 |
       D3/1 G3/1 Bb3/1 Eb4/1 | D4/1.5 A3/1 G3/1.5 |
       Bb2/1 F3/1.5 E4/1 D4/.5 | A3/2.75''',.76,-.27,.64,.31)
    phrase(s,'harp',28,'_/2 Bb4/1 D5/1 | A4/1 G4/2 | _/2 E4/1 F4/1 | F#4/2 A4/1.2',.46,.32,.65,.25)
    s.finish()


def creuset():
    # The foundry. A low bow articulates 3+3+2, then yields to the hammer.
    seq=('d pD d g b pD ds A '
         'd b d g p b ds A '
         'f cG b df pD d g A '
         'd pD d pD b g pD as '
         'd b f cG d g p A '
         'd pD dd g b pD ds as').split()
    s=Score('creuset',108,len(seq),4,3.28,1289)
    for i,ch in enumerate(seq):
        t,p=4*i,CHORD[ch]
        dyn=[.69,.85,.77,.55,1.0,.67][i//8]
        sparse=i in (7,14,15,23,31,39,46,47)
        if 24<=i<32:
            s.note('cello',t+.11,p[0],3.62,.64,-.16,.5)
            if i in (24,27):
                s.note('steel',t+.27,p[0],2.7,.7,.25,.54,.24)
                s.note('steel',t+.72,p[1],1.7,.45,.3,.6,.24)
        else:
            if i not in (15,31,47):
                for u,n in [(0,0),(1.5,1),(3,0)][:1 if sparse else 3]:
                    s.note('spic',t+u,p[n],.72,(.63 if u else .84)*dyn,-.2,.51,.085)
            if i%8 in (0,1,2,4,6):
                s.note('viola',t+.16,p[2],3.2,.42*dyn,.28,.53)
            if i%8 in (0,4,6):
                s.note('cello',t+.06,p[0],3.4,.76*dyn,.1,.53)
            line=['0213.241','021.314.','0.321324','021.2.32','0.12.134','0312.43.','0.312.24','0..1...2'][i%8]
            if i in (15,23,47):
                line='0.......'
            for j,k in enumerate(line):
                if k!='.':
                    a=int(k)
                    s.note('steel',t+.5*j,p[a],1.25 if not j else .79,dyn*(.73 if not a else .48),-.32,.42,.18)
        if i%4 in (1,3) and i not in (15,23,47):
            s.note('hammer',t+(1.5 if i%4==1 else 3),30 if i%4==1 else 35,.52,.138*dyn,.46,.7,.19)
        if i in (8,12,16,20,32,34,36,40):
            roll(s,i,'nylon',ch,1.7,.33*dyn,.39)
        if not sparse and (i<23 or i>29):
            for u,g,k in [(0,.67,33),(1.5,.30,38),(3,.49,35),(3.53,.29,37)][:2+(i%2 if i<32 else 2)]:
                s.note('drum',t+u,k,.92,g*dyn,-.1 if k<36 else .1,.5,.03)
        if i in (15,23,31,39):
            for j,k in enumerate((1,2,3,4)):
                s.note('pluck',t+2+.5*j,p[k],.5,.53,-.1,.44)
    refrain='''_/1 A3/.5 D4/1 Eb4/.5 F4/.5 Eb4/.5 | D4/1.5 G3/.5 Bb3/.5 D4/1.25 |
        F4/1 A4/.5 G4/.5 F4/.5 D4/1 A3/.5 | Bb3/1.5 D4/.5 G4/1 F4/.5 D4/.5 |
        F4/.5 D4/1 Bb3/1 F3/.5 A3/1 | G3/.5 Bb3/.5 Eb4/1 D4/.5 Bb3/.5 G3/1 |
        A3/1 D4/1.5 A4/1 G4/.5 | E4/1 C#4/1 A3/1'''
    phrase(s,'nylon',0,refrain,1.06,.23,.41,.2)
    phrase(s,'violin',8,'''A4/1 D5/1.5 A4/1.25 | Bb4/2 D5/1.5 | A4/1 F4/1.25 D4/1.5 |
        G4/1 A4/.5 Bb4/1.5 D5/.8 | Eb5/1.5 D5/1 Bb4/1.5 | F4/2 D4/1 F4/1 |
        A4/1.5 G4/1 D4/1.25 | E4/2.6''',.69,.26,.55,.13)
    phrase(s,'harp',13,'_/2 D4/.5 F4/.5 A4/1 | D5/2.6 | C#5/1 A4/1',.54,-.46,.66,.35)
    phrase(s,'nylon',16,'''A3/.5 C4/.5 F4/1 E4/.5 C4/.5 A3/1 |
        G3/.5 C4/1 E4/1 D4/.5 G3/1 | Bb3/1 F4/1 D4/.5 A3/.5 F3/1 | A3/1 D4/1 F4/2 |
        G4/1 Eb4/1 D4/.5 Bb3/.5 G3/1 | F3/1 A3/.5 D4/1.5 F4/1 | G4/1 D4/1 Bb3/1.5 D4/.5 |
        E4/1.5 C#4/1.75''',.96,.21,.38,.15)
    phrase(s,'flute',19,'_/2 D5/1 A4/1 | Bb4/1 D5/1 Eb5/2 | A4/2 D5/1.5 | Bb4/2 G4/1.5 | A4/2.3',.59,-.25,.62,.26)
    phrase(s,'viola',24,'''_/1 D4/1.5 A3/1.5 | G3/2 Eb3/2 | F3/1 A3/1.5 D4/1.5 |
        Eb4/1 D4/1.5 Bb3/1.25 | A3/1 F3/1.5 D3/1.5 | G3/2 Bb3/1.5 |
        Eb4/1.5 D4/1 Bb3/1.5 | A3/2.5''',.76,.2,.67,.15)
    phrase(s,'harp',26,'_/2 A4/1 F4/1 | G4/2 Eb4/2 | F4/2.5',.56,-.31,.55,.22)
    phrase(s,'violin',32,'''D4/1 A4/1 D5/1.5 | F5/1 D5/1.5 Bb4/1.25 | C5/2 A4/2 |
        G4/1 E4/1 C5/1.7 | D5/2 F5/1.5 | G5/1 D5/1.5 Bb4/1.25 |
        G4/1.5 Eb4/1.5 D4/1 | E4/1 A4/2.5''',.69,.15,.54,.18)
    phrase(s,'nylon',36,'_/1 A3/.5 D4/1 E4/.5 F4/1 | G4/2 Bb3/.5 D4/1 | G4/1.5 Eb4/1 Bb3/1.5 | A3/2',.85,-.05,.45,.2)
    phrase(s,'harp',40,refrain,.53,.29,.58,.21)
    s.finish()


def ouverture():
    # What the player hears first. A short steel-string invitation, then
    # a woodwind answer and a smaller restatement from the other bank.
    seq=('d bF cG ds b cE g A '
         'f b c fA g bD G as '
         'd dC G b f cG g as').split()
    s=Score('ouverture',79,len(seq),4,3.17,149)
    for i,ch in enumerate(seq):
        t,p=i*4,CHORD[ch]
        if i in (0,3,8,11,16,19,22):
            roll(s,i,'nylon',ch,2.95,.47,-.27)
            s.note('harp',t+.21,p[4]+12,1.82,.32,.42,.57,.35)
        else:
            pattern=['0.1.2342','0..1243.','0.124.31','01.32.1.'][i%4]
            for j,k in enumerate(pattern):
                if k!='.':
                    s.note('nylon',t+j/2,p[int(k)],2.7 if k=='0' else 1.47,
                           .82 if k=='0' else .44,-.25,.39,.14)
        if 1<=i<22 and i!=7:
            s.note('cello',t+.04,p[0],3.6,.46 if i<8 else .6,-.025,.57,.03)
        if 6<=i<20 and i not in (7,15):
            s.note('viola',t+.08,p[3],3.31,.37,.29,.49,.04)
        if 8<=i<16:
            s.note('drum',t,38,1.24,.345,-.11,.62)
            for j,k in [(1.5,1),(2.5,2),(3,1)]:
                s.note('pluck',t+j,p[k],.64,.315,.21,.53)
        if i in (3,7,15):
            for j,k in enumerate([1,2,3,4,5]):
                s.note('harp',t+2.75+j*.23,p[k],.96,.28+.029*j,-.44+j*.18,.54,.29)
    phrase(s,'steel',0,'''_/.5 A3/.5 D4/1 E4/.5 F4/1 E4/.5 | D4/1.5 A3/.5 Bb3/1 D4/1 |
           C4/.75 D4/.25 E4/1 G4/1 E4/.5 D4/.5 | A3/2.5 _/.5 D4/1 |
           F4/1 D4/.5 Bb3/1.5 D4/.5 F4/.5 | G4/1.5 E4/.5 C4/1.5 |
           Bb3/.5 D4/1 A4/.5 G4/.75 F4/.25 D4/1 | E4/1 C#4/.75 D4/.25 E4/1.75''',1.02,.15,.36,.18)
    phrase(s,'flute',8,'''A4/2 C5/.75 A4/.25 G4/1 | F4/1 Bb4/1.5 A4/.5 F4/1 |
           G4/1 C5/2 D5/.5 E5/.5 | F5/2.5 C5/1 | Bb4/2 G4/1 A4/1 |
           F4/1.5 D5/1.5 F5/.5 D5/.5 | B4/1 A4/.5 G4/1 D5/1 | E5/2.75''',.79,-.08,.57,.18)
    phrase(s,'steel',10,'_/1.5 G3/.5 C4/.5 D4/.5 E4/1 | F4/2.5 G4/1 | D4/2 A3/1 G3/1 | F3/2',.73,.33,.46,.18)
    phrase(s,'violin',11,'_/1 A4/2.5 | G4/2 Bb4/1.75 | A4/1 F4/1 D4/2 | G4/2.25 B4/1.5 | A4/3',.44,-.39,.61)
    phrase(s,'harp',16,'''_/.5 A3/.5 D4/1 E4/.5 F4/1 E4/.5 | D4/1 A3/1 F3/.5 A3/1 D4/.5 |
           G4/1 B3/.5 D4/.5 A4/1.25 G4/.75 | F4/2.5 A3/.5 Bb3/.5 D4/.5 |
           C4/1.5 A3/1 C4/1 | E4/1 G4/.5 E4/1 D4/.5 C4/1 |
           D4/1 G3/2 Bb3/1 | A3/2.5''',.56,.31,.57,.24,12)
    phrase(s,'steel',19,'_/2 A3/.5 D4/.5 C4/1 | A3/1 F3/1 C4/1 | G3/1.5 E3/1.5 | D3/.5 G3/.5 A3/.5 Bb3/.5 D4/1.5 | E4/2 A3/1',.72,-.1,.49,.21)
    s.finish()


def gardiens():
    # A five-beat pursuit. Short friction sounds anticipate the first downbeat
    # of the answering phrases. The middle eight just have plucks and breaths.
    seq=('d p b A d g p as '
         'd b f cG g b ds A '
         'pD d pD d g p b A '
         'd p b A df cE g as').split()
    s=Score('gardiens',113,len(seq),5,3.3,44)
    for i,ch in enumerate(seq):
        t,p=5*i,CHORD[ch]
        thin=16<=i<23
        dyn=[.83,.91,.61,1][i//8]
        if not thin:
            for j,pitch in enumerate([0,1,2,0,2,1] if i%8!=7 else [0,1,2]):
                u=[0,.75,1.5,3,3.72,4.25][j]
                s.note('spic',t+u,p[pitch],.4,(.69 if not pitch else .42)*dyn,-.16,.38,.092)
            for u,n,g in [(0,32,.57),(1.5,40,.32),(3,34,.43),(4,37,.27)]:
                if u>=3 and i%8==7:
                    continue
                s.note('drum',t+u,n,.96,g*dyn,.1,.41,.042)
            if i%4!=3:
                roll(s,i,'steel',ch,1.87,.41*dyn,.28,i%4==1)
            if i%2:
                s.note('hammer',t+2.5,27,.36,.084,-.38,.64,.08)
            if 8<=i<16 or i>=24:
                s.note('cello',t+.03,p[0],3.81,.54*dyn,.15,.49)
        pat=['0.21.43241','0..2131.42','021.3.2412','0.1243.21.'][i%4]
        for j,k in enumerate(pat):
            if k!='.':
                s.note('nylon' if thin else 'steel',t+j/2,p[int(k)],1.05 if j else 2.75,
                       dyn*(.64 if k=='0' else .42),-.38,.4,.12)
        if thin:
            s.note('pluck',t,p[0],.8,.58,.13,.58,.17)
            s.note('pluck',t+3,p[1],.6,.38,.24,.59)
            s.note('viola',t+.23,p[3],4.22,.41,.3,.58)
    lead='''D4/1 A3/.5 D4/.5 E4/.5 F4/.5 A4/1 F4/.5 A4/.5 | G4/1.5 Eb4/1 D4/.5 Bb3/1.5 G3/.5 |
        D4/.5 F4/.5 Bb4/1.5 A4/.5 F4/.5 D4/1.5 | E4/1 C#4/.75 D4/.25 E4/1 A3/1.5 |
        _/.5 A3/.5 D4/1 E4/.5 F4/.5 E4/.5 D4/1.5 | Bb3/1 D4/1 G4/.75 A4/.25 Bb4/1 D4/1 |
        G4/1.5 Eb4/.75 D4/.75 Bb3/1 G3/1 | A3/1 E4/1 D4/1 A3/1.25'''
    phrase(s,'nylon',0,lead,1.0,.19,.37,.12)
    phrase(s,'violin',8,'''D4/1 F4/1 A4/1 D5/1.8 | Bb4/2 F4/1 D5/1.75 |
        A4/1.5 C5/1.5 F5/1.75 | E5/1.5 C5/1.5 G4/2 | Bb4/1 D5/1 G5/1 A5/1.5 |
        F5/3 D5/1.75 | A4/2 G4/1 D4/1.75 | E4/1 C#4/1 A3/2.5''',.79,-.04,.43,.09)
    phrase(s,'nylon',10,'_/3 F4/.5 G4/.5 A4/1 | E4/1 D4/1 C4/1 G3/1.5 | D4/1 G4/1 A4/1.5 G4/1 F4/.5 | D4/1.5 F3/1 Bb3/2',.73,.33,.39,.17)
    phrase(s,'harp',16,lead,.57,-.11,.61,.23,12)
    phrase(s,'flute',19,'_/3 A4/1 D5/1 | G4/1 Bb4/1.5 A4/.5 G4/2 | G4/1 Eb5/2 D5/1.7 | Bb4/3 D5/1.65 | C#5/2.5',.68,.07,.59,.21)
    phrase(s,'nylon',24,lead,.95,.18,.36,.08)
    phrase(s,'violin',24,'A4/2.7 D5/2 | Eb5/2.8 G4/2 | Bb4/3 F4/1.7 | E4/1.5 C#4/1 A3/2 | A4/3 D5/1.5 | C5/2 G4/2 | Bb4/3 G4/1.8 | A4/2',.52,-.32,.59,.13)
    s.finish()


if __name__ == '__main__':
    tracks={fn.__name__:fn for fn in (ouverture,village,mine,aqueducs,geodes,creuset,gardiens)}
    index()
    for track in sys.argv[1:] or tracks:
        tracks[track]()
    (OUT/'instruments.json').write_text(json.dumps(sorted(USED),indent=2)+'\n')
