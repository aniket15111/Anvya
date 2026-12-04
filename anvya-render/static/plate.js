/* Seeded food illustration. All coordinates are relative to the plate centre. */
const ctx=document.querySelector('#plate').getContext('2d');
let seed=48;
function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
function oval(x,y,rx,ry,angle,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
ctx.translate(303,218);ctx.rotate(-.13);
ctx.shadowColor='#09281e99';ctx.shadowBlur=22;ctx.shadowOffsetY=12;
oval(0,0,221,193,0,'#d6c9a9');ctx.shadowBlur=0;ctx.shadowOffsetY=0;
oval(0,-3,218,190,0,'#eeead7');oval(0,-3,208,180,0,'#506858');oval(0,-3,206,178,0,'#f5edcf');oval(0,-3,193,166,0,'#d6c8a0');
function scatter(cx,cy,rx,ry,n,draw){for(let i=0;i<n;i++){let a=random()*Math.PI*2,r=Math.sqrt(random());draw(cx+Math.cos(a)*r*rx,cy+Math.sin(a)*r*ry)}}
scatter(-60,-57,118,89,3200,(x,y)=>oval(x,y,4+random()*3,1.9,random()*3,['#fff4cf','#dcc18d','#efdaa8','#fff8db'][Math.floor(random()*4)]));
scatter(-76,68,91,67,850,(x,y)=>{let a=random()*3;oval(x,y,5,3.4,a,'#985026');oval(x-1,y-1,4,2.7,a,['#e7a032','#d88b2b','#edb04a'][Math.floor(random()*3)])});
scatter(85,-45,76,91,410,(x,y)=>{let a=random()*4;oval(x,y,10,4.7,a,['#427542','#648b41','#376837','#86a24d'][Math.floor(random()*4)])});
for(let i=0;i<7;i++){let x=25+i*17,y=106-i*6;oval(x,y,32,21,-.6,'#668e50');oval(x,y-2,29,18,-.6,'#d8e3aa');for(let j=0;j<8;j++){let a=j*.8;oval(x+Math.cos(a)*12,y+Math.sin(a)*7,3,1.6,a,'#a8bc79')}}
for(let [x,y] of [[125,21],[86,24],[110,53]]){oval(x,y,21,17,-.5,'#a54227');oval(x-1,y-2,18,14,-.5,'#da6040');for(let j=0;j<8;j++){let a=j*.785;oval(x+Math.cos(a)*10,y+Math.sin(a)*7,2.7,1.3,a,'#f1b867')}}
scatter(-24,15,30,23,16,(x,y)=>oval(x,y,7,3,random()*3,'#598346'));
