const pigments=['#313244','#00feb5','#f5c2e7','#89b4fa']
export function drawScreen(c:CanvasRenderingContext2D,step:number,blink:boolean){
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  c.fillStyle='#11111b'
  c.fillRect(0,0,820,540)
  c.fillStyle='#9399b2';c.font='bold 27px monospace'
  c.fillText(step>=100?'AFTER HOURS':step>=20?'CRASH579 / ARCH':step>=10?'CRASH579 / EDIT':'CRASH579',32,58)
  c.fillStyle='#00feb5';c.fillText('●',746,56)
  if(step===0){
    const cat=['00010000000001000','00011000000011000','00012100000121000','00012211111221000','00011111111111000','00111441114411100','00111441114411100','00111111211111100','00011111111111000','10001111111110000','01001111111110000','00111111111111000','00011111111111000']
    cat.forEach((row,y)=>[...row].forEach((color,x)=>{
      if(!Number(color))return
      c.fillStyle=color==='4'?(blink&&y===5?'#00feb5':'#11111b'):pigments[+color]
      c.fillRect(195+x*25,87+y*25,26,26)
    }))
    c.fillStyle='#11111b'
    for(const i of [-1,1]){
      c.fillRect(404+i*14-9,284,18,7)
      c.fillRect(404+i*25-4,278,8,10)
      c.fillStyle='#eff1ff'
      if(!blink)c.fillRect(406+i*62,218,9,9)
      c.fillStyle='#11111b'
      for(let j=0;j<2;j++)c.fillRect(404+i*159-28,258+j*23,56,6)
    }
    c.font='bold 33px monospace';c.fillStyle='#b4befe'
    c.fillText('> hello, world'+(blink?'':'_'),254,483)

  }else if(step>=100){
    const active=Math.floor((step-100)/16),mask=(step-100)%16
    const colors=['#00feb5','#fab387','#b4befe','#f5c2e7']
    for(let channel=0;channel<4;channel++){
      const on=mask&(1<<channel)
      for(let x=0;x<7;x++){
        const height=on?1+Math.round(6*Math.sin((x+1)*Math.PI/8)):1
        for(let band=0;band<height;band++){
          rect(on?colors[channel]:'#313244',44+channel*188+x*24,333-band*35,18,28)
        }
      }
    }
    for(let x=0;x<8;x++)rect(x===active?'#cdd6f4':'#585b70',42+x*94,424,77,38)
  }else if(step>=20){
    const panels=step===20?[[40,260,332,90],[346,304,332,90],[664,151,332,90]]:
      [[40,424,332,90],[478,297,157,90],[478,297,161,261]]
    panels.forEach(([x,w,h,y],i)=>{
      const accent=['#00feb5','#fab387','#b4befe'][i]
      rect(accent,x,y,w,h);rect('#1e1e2e',x+6,y+30,w-12,h-36)
      for(let row=0;row<Math.floor((h-60)/26);row++)rect(row%3?'#a6adc8':accent,x+22,y+52+row*26,(w-48)*(.59+(row%4)*.1),12)
    })
    c.fillStyle='#cdd6f4';c.font='bold 39px monospace'
    c.fillText(step===20?'niri':'hyprland',40,484)
  }else{
    // A four-shot cut with a wide skyline, cabin detail and a passing train.
    const index=step-10
    rect('#45475a',0,78,820,370)
    rect('#cba6f7',0,230,820,200)
    rect('#f38ba8',0,270,820,170)
    if(index===3){
      rect('#181825',0,78,820,370)
      c.fillStyle='#cdd6f4';c.font='bold 100px monospace'
      c.fillText('CUT.',285,305)
    }else{
      rect('#f9e2af',550,146,76,76)
      rect('#f9e2af',536,160,104,49)
      for(let x=0;x<14;x++){
        const y=149+((x*11)%5)*28
        rect('#313244',x*65,y,62,380-y)
        for(let w=0;w<3;w++)rect(x%2?'#f9e2af':'#b4befe',x*65+11+w*16,y+19,10,14)
      }
      rect('#181825',0,380,820,74)
      rect('#fab387',0,380,820,8)
      const zoom=index===1?2.4:1,x=[-85,-326,452][index]
      c.save()
      c.translate(x,375);c.scale(zoom,zoom)
      rect('#cdd6f4',0,-117,460,117)
      rect('#00feb5',0,-39,460,16)
      for(let w=0;w<6;w++){
        rect('#1e1e2e',14+w*74,-99,59,49)
        rect('#94e2d5',17+w*74,-94,37,39)
      }
      c.restore()
    }
    for(let i=0;i<4;i++)rect(index===i?'#00feb5':'#45475a',54+i*179,475,163,27)
  }
  c.fillStyle='#05031c1c'
  for(let y=0;y<540;y+=5)c.fillRect(0,y,820,2)
}
