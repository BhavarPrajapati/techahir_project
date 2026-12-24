// A procedural ribbon of light. The paths and particles share one surface.
(function animateWave(){
  const field=createDotField($('dotField'));
  const canvas=$('wave'),ctx=canvas.getContext('2d');
  const tau=2*Math.PI, sin=Math.sin,cos=Math.cos;
  let width=0,height=0,grad,frameId,previous=0,time=0,visible=false,paused=reduced.matches;
  let pointer=0,target=0;
  // Cache soft, luminous points so they don't require per-frame gradients.
  function point(colour){
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=64;
    const c=sprite.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'white');g.addColorStop(.095,'#fff');
    g.addColorStop(.17,colour);g.addColorStop(.32,colour+'70');g.addColorStop(1,colour+'00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
    return sprite;
  }
  const sparks=[point('#a564ff'),point('#5c9eff'),point('#ee90ff')];
  let seed=751;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const stars=Array.from({length:154},()=>[random(),random(),random()]);
  function resize(){
    const scale=Math.min(devicePixelRatio || 1,1.75);
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height) return;
    canvas.width=width*scale; canvas.height=height*scale;
    ctx.scale(scale,scale);
    grad=ctx.createLinearGradient(0,0,width,0);
    ['#4032a5','#9153ff','#b276ff','#6346ff','#419bff','#8052ff'].forEach((c,i)=>grad.addColorStop(i/5,c));
    draw();
  }
  function draw(){
    if(!width||!height) return;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#ab91ff';
    for(const [x,y,k] of stars){
      ctx.globalAlpha=.12+.58*k*k*(.5+.5*sin(time*1.5+x*34));
      ctx.fillRect(x*width,y*height+6*sin(time*.6+k*37),.45+1.25*k,.45+1.25*k);
    }
    const steps=width<520?90:146;
    const drift=.3*sin(time*.52)+pointer*.36;
    const yAt=(x,r)=>{
      const phase=tau*1.52*x+drift;
      return height*(.53+.225*sin(phase-.24+r*1.4)+.115*sin(phase*1.63+1.4-r*2+time*.45)
        +r*(.105+.1*cos(phase*1.5-time*.5))+.045*sin(time*.75+r*5+x*4));
    };
    ctx.strokeStyle=grad;ctx.fillStyle=grad;
    for(let j=0;j<=42;j++){
      const r=j/21-1;
      ctx.globalAlpha=.09+.27*(.5+.5*cos(7*r+.8*sin(time*.5)));
      ctx.lineWidth=j%7===0?1.3:.65;
      ctx.beginPath();
      for(let i=0;i<=steps;i++){
        const x=i/steps;
        ctx.lineTo(x*width,yAt(x,r));
      }
      ctx.stroke();
      if(j%2===0){
        ctx.globalAlpha=.63;
        for(let i=0;i<steps;i++){
          const x=(i+(time*.4%1))/steps;
          const d=.85+.55*cos(20*x+time+3*r);
          ctx.fillRect(x*width,yAt(x,r),d,d);
        }
      }
    }
    // A second tilted plane of dots creates depth across the folds.
    ctx.fillStyle='#7780ff';
    for(let i=0;i<=steps;i++){
      const x=i/steps,phase=8*x+time*.25;
      for(let j=0;j<21;j++){
        const r=j/20;
        const y=.56+.27*cos(phase+.9*r)+.37*r+.045*sin(phase*1.6-time);
        const d=(1.6-r*.9)*(.8+.25*cos(phase*2));
        ctx.globalAlpha=.58-.5*r;
        ctx.fillRect(x*width,y*height,d,d);
      }
    }
    for(let i=0;i<29;i++){
      const x=(.22+i*.618+time*(.022+(i%4)*.006))%1;
      const r=sin(i*11),size=(i%4?9:28)+6*sin(time*1.35+i);
      ctx.globalAlpha=.82;
      ctx.drawImage(sparks[i%3],width*x-size/2,yAt(x,r)-size/2,size,size);
    }
    ctx.globalAlpha=1;
  }
  function frame(now){
    if(!previous || now-previous>=32){
      const dt=previous?Math.min(.08,(now-previous)/1000):0;
      previous=now;
      field.draw(dt);
      if(visible){
        time+=dt;
        pointer+=(target-pointer)*.08;
        draw();
      }
    }
    frameId=requestAnimationFrame(frame);
  }
  function update(){
    cancelAnimationFrame(frameId);previous=0;
    const running=!paused&&!document.hidden&&!$('drawer').open;
    field.setRunning(running);
    if(running) frameId=requestAnimationFrame(frame);
    $('hero').classList.toggle('paused',!running||!visible);
    $('motion').innerHTML=icon(paused?'play':'pause');
    $('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation');
    $('motion').title=paused?'Play dots and wave':'Pause dots and wave';
  }
  $('hero').onpointermove=e=>target=e.offsetY/$('hero').offsetHeight-.5;
  $('hero').onpointerleave=()=>target=0;
  $('motion').onclick=()=>{paused=!paused;update()};
  reduced.addEventListener('change',()=>{paused=reduced.matches;update()});
  document.addEventListener('visibilitychange',update);
  new MutationObserver(update).observe($('drawer'),{attributes:true,attributeFilter:['open']});
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(canvas);
  resize();update();
})();
