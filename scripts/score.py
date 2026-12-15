"""Render 'After the Last Exam', an original four-movement theme in D.
From project root run node scripts/fetch-instruments.cjs and python scripts/score.py.
Requires NumPy and FFmpeg. Performances from Versilian Studios VSCO 2 CE (CC0).
Only the rendered stereo cues ship in the page.
"""
from pathlib import Path
import subprocess
import numpy as np

SR = 32000
rng = np.random.default_rng(712)
bank = {}
# Section seating from the point of view of the audience, and fine tuning in semitones.
pan = dict(harp=-.32, bell=.21, pizz=-.38, cello=.31, bass=.28, viola=.07,
           vln=-.3, horn=-.18, flute=.06, clar=.13)
tune = dict(harp=-.085, bell=.12, pizz=-.06, bass=-.03)
for file in Path('.work/music').glob('*.wav'):
    name, pitch = file.stem.split('-')
    key = (int(pitch[-1])+ (1 if name=='harp' else 2))*12
    key += 'C D EF G A B'.index(pitch[0]) + ('#' in pitch)
    cache = file.with_suffix('.npy')
    if not cache.exists():
        raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ar',str(SR),'-ac','2','-f','f32le','-'])
        data = np.frombuffer(raw, dtype='f').reshape(-1,2)
        mono = data.mean(axis=1)
        onset = np.nonzero(abs(mono)>abs(mono).max()*.04)[0][0]
        np.save(cache, data[max(0,onset-160):])
    data = np.load(cache).astype('f')
    power = np.mean(data[:len(data)//1600*1600].reshape(-1,3200)**2,axis=1)**.5
    level = np.mean(np.sort(power)[-4:])
    bank.setdefault(name,{})[key] = data/level

# Bass and moving inner voices. The same upward sixth recurs in different orchestrations.
chords = {
 'D': [38,57,62,66,69], 'D/F':[42,57,62,66,69], 'D/A':[45,57,62,66,69],
 'G':[43,55,59,62,69], 'B':[47,54,59,62,66], 'E':[40,55,59,62,67],
 'A':[45,57,61,64,69], 'A/C':[49,57,61,64,69], 'F':[42,54,57,61,64],
 'As':[45,55,59,62,64], 'C':[48,55,60,64,67], 'Gm':[43,55,58,62,67],
 'G/B':[47,55,62,67,71], 'Bb':[46,53,58,62,65], 'D7':[42,57,60,62,69],
}
A = ['D','A/C','B','D/F','G','D/F','E','A']
B = ['G','A','F','B','E','Gm','D/A','A']
C = ['D','D7','G','Gm','D/F','E','As','D']
# Pairs of MIDI note and length in eighths. Zero indicates a rest.
theme = [
 [0,1,69,1,78,3,76,1], [76,3,73,2,69,1], [71,2,73,1,74,2,78,1],[69,5,0,1],
 [0,1,67,1,76,3,74,1], [74,2,73,1,69,2,66,1],[67,2,69,1,71,2,74,1],[73,4,69,1,73,1]]
lift = [
 [74,3,79,2,78,1],[76,2,73,1,69,2,76,1],[78,3,81,2,79,1],[78,3,74,2,71,1],
 [76,2,74,1,71,2,67,1],[70,3,74,2,79,1],[78,2,76,1,74,2,69,1],[76,3,73,2,69,1]]
home = [
 [81,3,78,2,76,1],[74,2,72,1,69,2,66,1],[67,1,71,1,74,1,79,2,78,1],[77,3,74,2,70,1],
 [69,2,74,1,78,2,76,1],[76,2,74,1,71,2,67,1],[69,2,71,1,76,2,73,1],[74,5,0,1]]
answer = [
 [66,3,64,2,62,1],[61,4,64,2],[62,3,66,2,69,1],[66,5,0,1],
 [59,3,62,2,67,1],[66,3,62,3],[64,2,67,1,71,2,69,1],[64,3,61,2,0,1]]
def hall(x):
    # Decorrelated early reflections followed by a dark, diffuse 2.8 second tail.
    t=np.arange(SR*3)/SR
    y=x.copy()
    n=len(x)
    for c in range(2):
        ir=rng.standard_normal(len(t))*np.exp(-2.55*t)*np.clip((t-.031)*32,0,1)
        ir=np.convolve(ir,[.1,.24,.32,.24,.1],'same')
        ir*=.39/np.linalg.norm(ir)
        for sec,gain in [(.024,.13),(.045,.095),(.081,.08),(.146,.057)]:
            ir[int((sec+rng.uniform(0,.007))*SR)]+=gain
        mono=x.mean(axis=1)
        # Circular convolution keeps the reverb exactly continuous on loop.
        y[:,c]+=np.fft.irfft(np.fft.rfft(mono)*np.fft.rfft(ir,n=n),n=n)
    return y

def render(title, harmony, line, seconds, db):
    # Small ritardandos at phrase endings, recovered over the next phrase.
    weights = np.array([1,.98,1,1.025,.995,.98,1,1.045]*(len(line)//8))
    starts = np.r_[0, np.cumsum(weights)] * seconds/weights.sum()
    n = round(SR*seconds)
    mix = np.zeros((n,2),'f')
    for j, (ch,mel) in enumerate(zip(harmony,line,strict=True)):
        root,lo,mid,hi,top = chords[ch]
        step=(starts[j+1]-starts[j])/6
        bar=j%8
        wave=[.77,.79,.93,.76,.86,.93,1,.72][bar]
        if title=='bloom': wave*=[.54,.5,.56,.74,.85,1,1.25,1.4,1.54,1.4,1.48,1.27,1.3,1.22,1,.82][j]
        if title=='book' and j>=11: wave*=.6
        def play(inst, key, at, length, vel, swell=.0):
            if not key: return
            pluck=inst in ('harp','bell','pizz','bass')
            src=min(bank[inst],key=lambda v:abs(v-key))
            sample=bank[inst][src]
            rate=2**((key-src-tune.get(inst,0)+rng.normal(0,.022))/12)
            sustain=length*step
            release=.42 if not pluck else .62
            frames=min(int((len(sample)-2)/rate),int((sustain+release)*SR))
            ix=np.arange(frames)*rate
            a=ix.astype('i')
            data=sample[a]+(sample[a+1]-sample[a])*(ix-a)[:,None]
            attack=.002 if pluck else min(sustain*.39,.24 if inst in ('cello','viola','vln') else .105)
            if swell: attack*=1.55
            t=np.arange(frames)/SR
            env=np.sin(1.57*np.minimum(1,t/attack))**2
            env*=np.sin(1.57*np.minimum(1,(frames/SR-t)/release))**2
            env*=1-swell*np.cos(np.minimum(1,t/sustain)*np.pi)
            position=pan[inst]+rng.uniform(-.06,.06)
            if inst=='harp' and key>74:
                vel*=.84
            data*=env[:,None]*vel*wave*rng.uniform(.945,1.055)*np.sqrt([1-position,1+position])
            start=int((starts[j]+at*step+rng.normal(0,.009)-attack*.52)*SR)%n
            cut=min(frames,n-start)
            mix[start:start+cut]+=data[:cut]
            if cut<frames: mix[:frames-cut]+=data[cut:]
        reveal=title=='bloom'
        dance=title=='memories'
        gentle=title in ('book','letter')
        play('cello',root,0,5.94,.46 if not dance else .26,.26)
        if j or not gentle:
            play('viola',mid,0,5.9,.28,.28)
            play('vln',hi,0,5.95,.23,.25)
        if dance or (reveal and j<6):
            play('bass',root,0,2,.97)
            play('bass',lo,3,1.5,.55)
            for beat in [1,2,4,5]:
                play('pizz',hi if beat%3==1 else mid,beat,.9,.53 if beat%3==1 else .29)
        if reveal or (dance and 8<=j<16):
            play('horn',lo,0,5.7,.33,.33)
            play('viola',lo,0,5.7,.28,.4)
            if j>=6: play('horn',mid,0,5.87,.22,.33)
        arp=[root+12,lo,mid,hi,top,mid+12] if j%2==0 else [root+12,mid,hi,top,hi,mid]
        for i,k in enumerate(arp):
            if (dance or title=='letter') and i in (1,4): continue
            play('harp',k,i,4.5,[.83,.5,.39,.61,.39,.34][i])
        if (reveal and j in (3,7,10,14)) or (j==7 and not gentle) or (title=='book' and j==0):
            for i,k in enumerate([lo,mid,hi,lo+12,mid+12,hi+12,lo+24,mid+24,hi+24]):
                play('harp',k, (0 if not j else 3.08)+i*.312,3,.28+i*.019)
        beat=0
        for k,dur in zip(mel[::2],mel[1::2]):
            if k:
                strong=1 if dur>1 else .81
                if title=='book':
                    play('harp',k,beat,4.4,1.19*strong)
                    if 3<=j<12: play('flute',k,beat,dur,.42*strong)
                if dance:
                    play('flute' if j<8 or j>=16 else 'vln',k,beat,dur,.7*strong)
                    if j>=8: play('clar',k-12,beat,dur,.5*strong)
                if reveal:
                    play('vln',k,beat,dur,.78*strong)
                    play('flute',k,beat,dur,.54*strong)
                    play('horn' if dur>1 else 'clar',k-12,beat,dur,.58*strong)
                if title=='letter':
                    play('harp',k,beat,5,1.07*strong)
                    if j<12: play('clar',k-12,beat,dur,.41*strong)
                if dur>=3 and (bar%2==0 or reveal or j==len(line)-1):
                    play('bell',k+12,beat+.04,5,.085 if not reveal else .14)
            beat+=dur
        if j<8 and (dance or reveal):
            b=0
            for k,dur in zip(answer[bar][::2],answer[bar][1::2]):
                play('cello',k,b,dur,.39)
                b+=dur
        assert beat==6
    x=hall(mix)
    x*=10**(db/20)/np.mean(x*x)**.5
    x=.9*np.tanh(x/.9)
    print(title,round(20*np.log10(np.mean(x*x)**.5),2),'dB RMS',round(abs(x).max(),2),'peak',flush=True)
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                    '-codec:a','libmp3lame','-b:a','112k','-metadata','title=After the Last Exam - '+title,
                    'memories/'+title+'.mp3'],input=x.astype('f').tobytes(),check=True)

render('book', A+C, theme+home, 36,-24)
render('memories', A+B+C, theme+lift+home, 48,-23)
render('bloom', B+C, lift+home, 30.6,-21.5)
render('letter', A+C, theme+home, 40,-25)

