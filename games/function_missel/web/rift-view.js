/* Expedition and workshop share the same terrain and world-to-screen projection. */
(function(root) {
  'use strict';
  const {at,path,circle,shine,rock,rocket}=Space;
  const tau=2*Math.PI, ink='#07142a', cream='#fff2cc', teal='#62ffdb', gold='#ffcc44';
  const c=document.getElementById('board').getContext('2d');

  function ring(x,y,r,color,width,a,b) {
    c.beginPath();c.arc(x,y,r,a,b);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }

  // The turret pivots, hardpoints and reactor are anchored to the hit coordinates.
  function machine(g,x,y,s,t) {
    const intact=(a,b)=>g.items.some(o=>o.kind===0&&o.x===a&&o.y===b);
    at(x,y,s,0,()=>{
      const hot=g.phase===2?'#ff6e43':'#72e8ff';
      const turn=t/1200;
      c.save();
      circle(0,0,8.25,'#310e3b44','#f3c3ff33',.08);
      c.setLineDash([.08,.36]);
      circle(0,0,8.65,null,'#ffbfaa99',.18);
      c.restore();
      for(const d of [-1,1]) {
        c.save(); c.scale(1,d);
        // Exhaust, heat shield and fins
        path('M4 1 L8.5 2.6 4.8 3.6 3 2.7Z',hot);
        path('M2 2 L5 1 8 3 5 4 7 7 2 6Z','#3b4269',ink,.25);
        path('M-1 3 L2 3 4 5 4 10 2 9 .5 6 -3 5Z','#762a46',ink,.28);
        path('M1 5 L3.7 5.6 3.7 9.4 2.6 8.5Z','#f07856');
        path('M-3 3 L1 5 0 7 -2 9 -5 8 -8 5Z','#394064',ink,.3);
        path('M-3 6 L0 6 -2 8 -4 7Z','#9a9cbc');
        for(let i=0;i<3;i++) path('M'+(-3.6+i*.6)+' 6.8 l-.5 1',null,ink,.22);
        // Cantilevered wing cannons
        path('M-4 -1 L-8 2 -8 5 -4 6 0 2Z','#203456',ink,.24);
        path('M-8 3 L-4.5 1.3 -2.7 2.2 -4.2 3.7 -7 4Z','#8086a8');
        const live=g.phase===0&&intact(11,-d*5);
        at(-5,5,1,live?Math.sin(turn*2)*.055:0,()=>{
          if(live) {
            path('M-1 -1.3 L-4 -1.3 -5 -.8 -5 .8 -4 1.3 -1 1.3Z','#404d73',ink,.24);
            path('M-2 -.75 L-4.6 -.75 -4.6 .75 -2 .75Z',hot,ink,.21);
            for(let i=0;i<3;i++) path('M'+(-4+i*.58)+' -1.2 l0 2.4',null,ink,.2);
          } else {
            path('M-1 -1.3 L-3 -1.3 -2.3 -.4 -3.2 .3 -2.6 1.3 -1 1.3Z','#31263d',ink,.24);
            path('M-3 -1.3 L-2.3 -.4 -3.2 .3 -2.6 1.3',null,'#fc7956',.16);
          }
          if(g.phase===1&&intact(11,-d*5)) {
            path('M-2 -1 L-1 -2 1 -2 2 -1 2 1 1 2 -1 2 -2 1Z','#293659',hot,.22);
            return;
          }
          circle(0,0,2.08,'#202643',ink,.3);
          circle(0,0,1.82,live?'#ba4350':'#363b52','#a995ae',.13);
          for(let i=0;i<8;i++) at(0,0,1,i*tau/8,()=>path('M1.55 0 L1.7 0',null,'#ffe5a3',.11));
          if(!live) path('M-1 -.7 L1 .7 M-1 .7 L1 -.7',null,'#15182b',.42);
        });
        c.restore();
      }
      circle(0,0,4.73,'#202236',ink,.32);
      circle(0,0,4.2,null,'#858aa9',.5);
      for(let j=0;j<12;j++) {
        const a=j*tau/12+turn*.23;
        ring(0,0,4.32,j%3?hot:'#363b5e',.28,a,a+.32);
        ring(0,0,3.85,'#09152d',.5,a+.22,a+.4);
      }
      for(const d of [-1,1]) {
        c.save();c.scale(1,d);
        path('M-4 .1 L-5.7 1.6 -4.6 2.7 -1 3.4 1 4.1 3 2.8 1.6 1.7 -2 1.4Z','#a94157',ink,.25);
        path('M-5.3 1.6 L-3.9 1.2 -2 1.7 .7 2 2.6 2.8 -1 2.7Z','#ff8252');
        path('M-4.7 2.25 L-1.8 2.8',null,'#ffce78',.13);
        path('M.9 2.5 L2.6 4.5 4.7 5 6.8 4.7 4.8 2.8 3.8 0Z','#495278',ink,.3);
        path('M3 4 L5 4.5 4 2 2 2Z','#9ea9cd');
        c.restore();
      }
      circle(0,0,2.75,'#121a32','#060e24',.15);
      circle(0,0,2.3,'#2f3861',hot,.1);
      for(let j=0;j<6;j++) {
        const a=j*tau/6-turn;
        ring(0,0,1.98,g.phase===0?'#838cab':hot,.37,a,a+.75);
      }
      if(g.phase===0) {
        circle(0,0,1.49,'#64263d');
        path('M-1.6 -.45 L1.5 -1 .7 .4 -.7 .4Z','#fb573b',ink,.17);
        circle(-.4,-.2,.35,cream);
      } else {
        circle(0,0,1.54,'#ff9361');
        circle(0,0,1.35,'#1c1c3a');
      }
    });
  }

  function target(x,y,size,t,boss,shielded,lit) {
    at(x,y,size,0,()=>{
      if(!boss) {
        for(let i=0;i<4;i++) at(0,0,1,i*tau/4+.2,()=>path('M.4 -.42 L1.74 0 .4 .42Z','#ff7059',ink,.16));
        circle(0,0,1.26,'#b13650',ink,.2);
      }
      circle(0,0,1.1,shielded?'#226396':'#ee8638',ink,.12);
      circle(0,0,.83,ink,shielded?'#53b8ff':gold,.22);
      circle(0,0,.5,shielded?'#5cdeff':cream);
      circle(-.16,-.14,.17,'white');
      if(shielded) {
        circle(0,0,1.55,'#25ccff44','#3af3ff',.08);
        for(let i=0;i<3;i++) {
          const a=i*tau/3+t*.002;
          ring(0,0,1.63,'#73f8ff',.17,a,a+1.68);
        }
      }
      if(lit) {
        for(let i=0;i<4;i++) at(0,0,1,i*tau/4,()=>path('M1.69 -.43 L1.69 .43 M1.52 0 L1.98 0',null,teal,.16));
        shine(-.87,-.95,.51);
      }
    });
  }
  function portal(x,y,s,t,exit) {
    at(x,y,s,0,()=>{
      const color=exit?'#e997ff':teal;
      circle(0,0,2.18,color+'22');
      circle(0,0,1.67,'#160e33',color,.12);
      for(let i=0;i<4;i++) {
        const a=i*tau/4+(exit?1:-1)*t*.002;
        ring(0,0,1.91,color,.23,a,a+.95);
        ring(0,0,1.26,color+'bb',.12,a+.4,a+1.55);
      }
      path('M-.4 -.6 L.39 0 -.4 .6',null,color,.29);
    });
  }
  function terrain(o,g,q,s,t,tick,edit) {
    const p=q(edit?o:Rift.at(o,g,tick));
    if(o.kind===4) {
      const exit=g.items.some(a=>a.kind===4&&a.x<o.x);
      portal(p.x,p.y,s,t,exit);
    } else if(o.kind===3) {
      at(p.x,p.y,s,0,()=>{
        circle(0,0,8.9,'#60d4ee0c');
        c.setLineDash([.13,.41]);
        for(const i of [3.4,5.6,8.9]) circle(0,0,i,null,'#9abaff75',.07);
        c.setLineDash([]);
        for(let i=0;i<5;i++) {
          const a=i*tau/5+t*.0008;
          circle(3.5*Math.cos(a),3.5*Math.sin(a),.13,'#c4e8ff');
        }
      });
      Space.ringed(p.x,p.y,s*1.93,-.32,['#f8eaff','#8988ff','#454294','#b6cdff']);
    } else if(o.kind===2) {
      at(p.x,p.y,s,0,()=>{
        path('M-3.3 0 L-3 -.42 3 -.42 3.3 0 3 .42 -3 .42Z','#3686bf',ink,.16);
        path('M-2.9 0 L2.9 0',null,'#8cffff',.36);
        for(let i=-2;i<=2;i++) path('M'+i+' -.32 l.3 .62',null,'#ffe9ff',.12);
      });
    } else if(o.kind===1||o.kind===5) {
      if(o.kind===5) {
        const mid=q(o);
        c.setLineDash([4,4]);
        c.beginPath();c.moveTo(mid.x,mid.y-3.5*s);c.lineTo(mid.x,mid.y+3.5*s);
        c.strokeStyle='#eac9ff';c.lineWidth=1;c.stroke();c.setLineDash([]);
      }
      rock(p.x,p.y,s*1.65,o.id);
      if(o.kind===5) {
        at(p.x,p.y,s,0,()=>path('M-.5 -.3 L0 -.87 .5 -.3 M-.5 .3 L0 .87 .5 .3',null,'#f0adff',.21));
        const ghost=!edit&&!g.shot&&g.plan.projections.get(o.id);
        if(ghost) {
          const next=q(ghost);
          c.setLineDash([4,4]);circle(next.x,next.y,s*1.65,'#bd92ff33','#fec0ff',1.5);c.setLineDash([]);
        }
      }
    }
  }

  function trace(points,limit,q,color,thickness,dash=[]) {
    c.beginPath();
    for(const [i,p] of points.entries()) {
      if(p.tick>limit) break;
      const a=q(p);
      if(!i||p.jump) c.moveTo(a.x,a.y);
      else c.lineTo(a.x,a.y);
    }
    c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=thickness;c.stroke();c.setLineDash([]);
  }
  function projectile(g,x,y,s,a,t) {
    if(g.ammo===0) return rocket(x,y,s,a,t);
    const color=Rift.ammo[g.ammo][3];
    at(x,y,s,a,()=>{
      path('M-1 -.24 L-2.4 0 -1 .24Z',color);
      path('M-.3 -.55 L-1.26 -.62 -1.03 0 -1.26 .62 -.3 .55Z',color,ink,.13);
      if(g.ammo===1) {
        // Corkscrew tip for the drill
        path('M-.8 -.6 L0 -.6 1.65 0 0 .6 -.8 .6Z',cream,ink,.14);
        path('M-.4 -.52 L-.7 .54 M.32 -.42 L0 .59 M.97 -.18 L.7 .28',null,'#128f8d',.22);
      } else if(g.ammo===2) {
        circle(0,0,.86,color,ink,.16);circle(0,0,.56,'#245f99',cream,.14);
        path('M-.12 -.33 L.23 0 -.12 .33',null,cream,.2);
      } else {
        for(let i=0;i<3;i++) at(0,0,1,t*.013+tau*i/3,()=>{
          circle(.78,0,.44,'#fc6445',ink,.1);circle(.86,0,.16,cream);
        });
        circle(0,0,.71,ink,color,.13);shine(0,0,.63);
      }
    });
  }
  function routes(g,q,s,t,tick) {
    const color=Rift.ammo[g.ammo][3];
    if(!g.shot&&g.items.some(o=>[2,3,4].includes(o.kind))) {
      // A fine line keeps the original handles intelligible after a warp or reflection.
      const guide=[];
      for(let x=-21;x<=21;x+=.25) guide.push({x,y:Rift.profile(g,x),tick:0});
      trace(guide,0,q,'#88dbe849',1,[2,5]);
    }
    for(const b of g.plan.paths) {
      const line=b.points;
      trace(line,Infinity,q,color+'33',s*.45);
      trace(line,Infinity,q,color,Math.max(2,s*.12),[s*.32,s*.34]);
      if(!g.shot) continue;
      trace(line,tick,q,color,s*.38);
      trace(line,tick,q,cream,s*.13);
      if(tick<line[0].tick||tick>=line.at(-1).tick) continue;
      const i=line.findLastIndex(p=>p.tick<=tick);
      const a=q(line[i]),next=q(line[i+1]);
      if(g.ammo===3) {
        circle(a.x,a.y,3*s,'#220d4d99','#ce80ff',2);
        for(let j=0;j<3;j++) {
          const start=t*.008+j*tau/3;
          ring(a.x,a.y,s*2.6,color,.12*s,start,start+1.5);
        }
        circle(a.x,a.y,1.2*s,'#04091e','#fa9ee9',3);
      } else projectile(g,a.x,a.y,s,Math.atan2(next.y-a.y,next.x-a.x),t);
    }
    for(const e of g.plan.events) {
      const p=q(e);
      if(e.from) {
        const a=q(e.from);
        const active=g.shot&&tick>=e.tick-13&&tick<=e.tick+22;
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(p.x,p.y);
        c.setLineDash(active?[]:[3,5]);c.strokeStyle=e.type==='warp'?'#b57dff88':active?'#fff883':'#ffbf7bb0';
        c.lineWidth=active?4:1.5;c.stroke();c.setLineDash([]);
      }
      if(e.type==='bounce'||e.type==='split') circle(p.x,p.y,.27*s,cream,color,2);
      if(e.type==='edge'||e.type==='stop') circle(p.x,p.y,.35*s,'#ff7166',cream,1.5);
    }
    if(!g.shot) {
      const [a,b]=g.plan.paths[0].points.slice(0,2).map(q);
      rocket(a.x,a.y,1.84*s,Math.atan2(b.y-a.y,b.x-a.x),t);
      const needsAim=g.items.some(o=>o.kind===0&&!g.plan.hits.has(o.id));
      const guide=g.guide?g.reference?.handles:g.index===0&&g.ammo===0&&!g.forms.some(Boolean)?[0,0,0]:null;
      for(let i=0;i<3;i++){
        const p=q({x:-7+i*14,y:g.handles[i]});
        const r=Math.max(10,s*.79);
        const far=q({x:0,y:10}),near=q({x:0,y:-10});
        c.setLineDash([3,6]);c.beginPath();c.moveTo(p.x,far.y);c.lineTo(p.x,near.y);
        c.strokeStyle='#93ffff6e';c.lineWidth=1;c.stroke();c.setLineDash([]);
        if(needsAim&&guide&&Math.abs(g.handles[i]-guide[i])>.25)
          Space.guide(p,r,q({x:0,y:guide[i]}).y,t);
        if(g.selected===i) circle(p.x,p.y,r*1.35,'#5dfaff29');
        circle(p.x,p.y,r,teal,g.selected===i?cream:ink,2);
        c.font='bold '+Math.max(12,s*.85)+'px Menlo,monospace';c.textAlign='center';c.textBaseline='middle';
        c.fillStyle=ink;c.fillText(i+1,p.x,p.y+1);
      }
    }
  }

  function draw(g,t,fx) {
    const surface=Space.field(g.edit||g.index<0?1:g.mission.boss?2:g.index%3);
    if(!surface) return;
    const {unit:s,screen:q}=surface;
    const tick=g.shot?.tick||0;
    c.save();
    if(g.edit) {
      for(let i=-17;i<=19;i++) for(let j=-10;j<=10;j++) {
        const a=q({x:i,y:j});
        circle(a.x,a.y,i%5===0&&j%5===0?2:1,'#aaffff69');
      }
      const a=q({x:-21,y:0});rocket(a.x,a.y,s*1.8,0,t);
    } else {
      const a=q({x:-22,y:-12}),b=q({x:22,y:12});
      c.setLineDash([3,7]);c.beginPath();
      c.moveTo(a.x,a.y);c.lineTo(b.x,a.y);c.moveTo(a.x,b.y);c.lineTo(b.x,b.y);
      c.strokeStyle='#94d6fa66';c.lineWidth=1;c.stroke();c.setLineDash([]);
      if(g.mission.boss) {
        const p=q({x:16,y:0});
        if(g.result!=='win') machine(g,p.x,p.y,s,t);
      }
    }
    for(const o of g.items) {
      if(g.shot&&g.plan.hits.get(o.id)?.tick<=tick) continue;
      terrain(o,g,q,s,t,tick,g.edit);
    }
    if(!g.edit&&g.result!=='win') routes(g,q,s,t,tick);
    for(const o of g.items.filter(o=>o.kind===0)) {
      const p=q(o);
      const hit=!g.edit&&g.plan.hits.get(o.id);
      if(g.shot&&hit?.tick<=tick) continue;
      const shieldHit=g.plan?.events.find(e=>e.type==='shield'&&e.id===o.id);
      const when=g.shot?tick:hit?.tick??shieldHit?.tick??g.plan?.projections.get(o.id)?.tick??(o.x+21)*8;
      const shielded=!g.edit&&Rift.shield(g,o,when);
      target(p.x,p.y,s,t,g.mission?.boss,shielded,!g.shot&&hit);
    }
    if(g.edit&&g.cursor) {
      const p=q(g.cursor);
      circle(p.x,p.y,s*1.54,'#78ffee22',g.tool==='delete'?'#ff635b':teal,2);
    }
    c.restore();
    if(g.index>=0&&g.result==='win') Space.passage(g,t);
    Space.blast(fx,q,s);
  }
  function flagship(x,y,size,t) {
    machine({phase:0,items:Rift.objects(Rift.phases[0].map)},x,y,size,t);
  }
  root.RiftView={draw,flagship};
})(globalThis);
