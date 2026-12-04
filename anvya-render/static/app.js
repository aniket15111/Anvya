const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=(offset=0)=>{let d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const initial={meals:[],profile:{budget:180,diet:'Vegetarian',exclude:'',goal:'Understand my meals'},shopping:[]};
let state=structuredClone(initial),period='Today';
let accountEmail='',version=null,ready=false,confirmed=null;
const gate=document.querySelector('#accountGate');
const workspace=document.querySelector('main');
function gated(html){
  ready=false;
  workspace.hidden=true;
  gate.hidden=false;
  gate.innerHTML=html;
  document.querySelector('nav').hidden=true;
  document.querySelector('#preferences').hidden=true;
}
function activate(journal){
  state=journal;
  confirmed=structuredClone(state);
  ready=true;
  gate.hidden=true;
  workspace.hidden=false;
  document.querySelector('nav').hidden=false;
  document.querySelector('#preferences').hidden=false;
  render();
}
async function writeJournal(journal){
  const response=await fetch('/api/account',{method:'PUT',headers:{'Content-Type':'application/json','X-CSRFToken':document.querySelector('[name=csrfmiddlewaretoken]').value},body:JSON.stringify({version,journal})});
  if(!response.ok)throw new Error(response.status===409?'Your journal changed elsewhere. Reload before trying again.':response.status===401?'Your session expired. Sign in again.':'Could not save your journal. Please try again.');
  version=(await response.json()).version;
}
async function save(){
  document.body.inert=true;
  try{await writeJournal(state);confirmed=structuredClone(state)}
  catch(error){state=structuredClone(confirmed);alert(error.message);render();return false}
  finally{document.body.inert=false}
  return true;
}
async function startAccount(){
  try{
    const response=await fetch('/api/account',{cache:'no-store'});
    if(response.status===401){location.replace('/login/');return}
    if(!response.ok)throw new Error();
    const account=await response.json();
    accountEmail=account.email;version=account.version;
    activate(account.journal || structuredClone(initial));
  }catch{gated('<h2>Could not load your account</h2><p>Check your connection and <a href="/">try again</a>.</p>')}
}
const labels=['Energy','Protein','Carbohydrates','Fat','Fibre','Iron'], units=['kcal','g','g','g','g','mg'];
function totals(items){return items.reduce((out,it)=>out.map((v,i)=>v+FOODS[it.food].values[i]*it.g/100),Array(6).fill(0))}
const fmt=(v,i)=>i===0?Math.round(v):Number(v.toFixed(1));
const recipes=[
 ['Dal & rice bowl','🍛',36,[[172421,150],[168878,150],[170457,60]]],
 ['Chana salad','🥗',28,[[173757,150],[170457,70],[170393,50]]],
 ['Curd rice','🍚',32,[[168878,150],[171284,120],[170393,40]]],
 ['Egg & spinach toast','🍳',42,[[173424,100],[172688,60],[168462,30]]],
 ['Banana yogurt bowl','🍌',25,[[173944,100],[171284,150]]],
 ['Aloo chana bowl','🥔',34,[[170438,120],[173757,120],[170457,50]]]
].map(([name,icon,cost,parts])=>({name,icon,cost,items:parts.map(([food,g])=>({food:String(food),g}))}));
const aliases={'172421':['dal','daal','lentils'],'173757':['chana','chickpeas'],'171284':['curd','dahi','yogurt'],'170438':['aloo','potatoes','potato'],'168462':['palak','spinach'],'168878':['rice','chawal'],'170457':['tomato','tomatoes'],'173424':['egg','eggs'],'172688':['bread','toast','wheat','gluten'],'173944':['banana'],'170393':['carrot'],'171413':['oil']};
function eligible(r){let p=state.profile;let banned=p.exclude.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
return r.cost<=p.budget/3 && r.items.every(({food})=>!(p.diet!=='Omnivore'&&food==='173424')&&!(p.diet==='Vegan'&&food==='171284')&&!banned.some(x=>[FOODS[food].name,...aliases[food],...(food==='171284'?['milk','dairy','lactose']:[])].some(n=>n.toLowerCase().includes(x))))}
function list(rows){return rows.length?rows.map(m=>'<div class="entry row"><div><strong>'+esc(m.name)+'</strong><span class="muted">'+esc(m.date)+' · '+esc(m.type)+' · '+fmt(totals(m.items)[0],0)+' kcal</span></div><button class="light" data-edit="'+esc(m.id)+'">Edit</button><button class="light" data-delete="'+esc(m.id)+'">Delete</button></div>').join(''):'<p class="hint">Your journal is ready. Log your first meal to see its ingredients and estimated nutrients here.</p>'}
function render(){if(!ready)return;let page=location.hash.slice(1)||'overview';if(!['overview','journal','planner','insights'].includes(page))page='overview';
document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('current',a.hash==='#'+page));$('.hero').hidden=page!=='overview';$('.hero').style.display=page==='overview'?'':'none';
let rows=[...state.meals].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));let section=$('#screen');
if(page==='overview'){let chosen=rows.filter(m=>m.date>=day(period==='Today'?0:-6)&&m.date<=day()),t=totals(chosen.flatMap(m=>m.items));
section.innerHTML='<div class="sectionhead"><div><small>YOUR DASHBOARD</small><h2>Nutrition overview</h2></div><select id="period" aria-label="Nutrition period"><option>Today</option><option>Last 7 days</option></select></div><div class="cards">'+nutrientCards(t)+'</div><p class="muted">'+(targets(state.profile).estimated?'Profile-based adult targets':'Reference targets ? complete your profile to personalise')+' ? Estimated from '+chosen.length+' logged meals · Fat '+fmt(t[3],3)+' g · Iron '+fmt(t[5],5)+' mg</p><div class="cols"><article><h3>Recent meals</h3>'+list(rows.slice(0,3))+'</article><article><small>LAST 7 DAYS</small><h3>Nutrition patterns</h3>'+insights()+'</article></div>';$('#period').value=period;$('#period').onchange=e=>{period=e.target.value;render()}}
if(page==='journal')section.innerHTML='<div class="sectionhead"><h2>Food journal</h2><button data-log>＋ Log a meal</button></div><article>'+list(rows)+'</article>';
if(page==='insights')section.innerHTML='<div class="sectionhead"><h2>Nutrition insights</h2></div><article><small>LAST 7 DAYS</small><h3>Your eating patterns</h3>'+insights()+'</article>';
if(page==='planner'){let visible=rankedRecipes();
section.innerHTML='<div class="sectionhead"><h2>Budget meal planner</h2><button class="light" id="planPrefs">Adjust preferences</button></div><p>₹'+state.profile.budget+' daily budget · ₹'+Math.floor(state.profile.budget/3)+' per meal across three meals · '+esc(state.profile.diet)+'</p><p class="hint">Suggestions consider your goal, recent food variety and recorded protein and fibre. Prices are illustrative. Check local prices and ingredients for your restrictions.</p><div class="tiles">'+visible.map(r=>'<article><div class="mealart">'+r.icon+'</div><h3>'+r.name+'</h3><p class="muted">'+r.items.map(it=>FOODS[it.food].name).join(', ')+'</p><b>₹'+r.cost+'</b> · '+fmt(totals(r.items)[0],0)+' kcal<div class="actions"><button data-recipe="'+recipes.indexOf(r)+'">Review meal</button><button class="light" data-shop="'+recipes.indexOf(r)+'">Add groceries</button></div></article>').join('')+'</div>'+(!visible.length?'<p>No recipes match this budget and these preferences.</p>':'')+'<article><h3>Grocery list</h3>'+shoppingList()+'</article>';$('#planPrefs').onclick=prefs}}
function shoppingList(){let sums={};for(let i of state.shopping)for(let it of recipes[i].items)sums[it.food]=(sums[it.food]||0)+it.g;return Object.keys(sums).length?'<p>'+Object.entries(sums).map(([id,g])=>FOODS[id].name+' · '+g+' g').join('<br>')+'</p><button class="light" id="clearShop">Clear list</button>':'<p class="hint">Add ingredients from any meal above.</p>'}
function modal(title,html){$('#modalTitle').textContent=title;$('#form').innerHTML=html;if(!$('#modal').open)$('#modal').showModal()}
function prefs(){let p=state.profile;modal('Your profile','<form id="prefForm"><label for="age">Age (adult profile)</label><input type="number" id="age" min="18" max="120" step="1"><label for="weight">Weight (kg)</label><input type="number" id="weight" min="30" max="350" step="0.1"><label for="height">Height (cm)</label><input type="number" id="height" min="100" max="250" step="0.1"><label for="equation">Sex coefficient for energy estimate</label><select id="equation"><option value="">Choose (optional)</option><option value="Female">Female</option><option value="Male">Male</option></select><label for="activity">Activity level</label><select id="activity"><option value="">Choose (optional)</option><option value="Sedentary">Sedentary</option><option value="Light">Light</option><option value="Moderate">Moderate</option><option value="High">High</option></select><p class="hint">Estimated maintenance energy uses the adult Mifflin?St Jeor equation and an activity multiplier. Incomplete profiles use a 2,000 kcal reference. Targets are planning estimates.</p><label for="budget">Daily food budget (₹)</label><input id="budget" type="number" min="1" max="100000" required><label for="diet">Dietary preference</label><select id="diet"><option>Vegetarian</option><option>Vegan</option><option>Omnivore</option></select><label for="exclude">Ingredients to avoid (comma-separated)</label><input id="exclude" placeholder="e.g. dairy, wheat"><label for="goal">Personal goal</label><select id="goal"><option>Understand my meals</option><option>Plan affordable meals</option><option>Explore dietary variety</option><option>Prioritise protein</option></select><p class="hint">Signed in as '+esc(accountEmail)+'. Your journal syncs to this account. <button type="submit" form="logoutForm" class="light">Sign out</button></p><div class="actions"><button>Save preferences</button><button type="button" class="light" id="export">Export data</button><button type="button" class="light" id="erase">Erase my data</button></div></form>');
for(let k of Object.keys(p))$('#'+k).value=p[k];$('#prefForm').onsubmit=async e=>{e.preventDefault();state.profile={age:Number($('#age').value)||null,height:Number($('#height').value)||null,weight:Number($('#weight').value)||null,equation:$('#equation').value,activity:$('#activity').value,budget:Number($('#budget').value),diet:$('#diet').value,exclude:$('#exclude').value,goal:$('#goal').value};if(await save())$('#modal').close();render()};
$('#export').onclick=()=>{let u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=u;a.download='anvya-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('#erase').onclick=async()=>{if(confirm('Erase all meals, preferences and groceries saved in this account?')){state=structuredClone(initial);if(await save())$('#modal').close();render()}}}
let draft=[];
function editor(m={}){draft=(m.items||[]).map(i=>({...i}));modal(m.id?'Review meal':'Log a meal','<form id="mealForm"><details><summary>Scan a food photo</summary><p class="hint">First use downloads a large AI model. The photo is processed on this device. Matches are limited to the food catalogue.</p><input id="photo" aria-label="Food photo" type="file" accept="image/jpeg,image/png,image/webp"><button type="button" id="scan">Identify food</button><p id="scanOutput" role="status"></p></details><label for="name">Meal description</label><input id="name" maxlength="100" required placeholder="e.g. Rice, dal and spinach"><button type="button" class="light" id="match">Find ingredients in description</button><label for="date">Meal date</label><input id="date" type="date" required><label for="type">Meal type</label><select id="type"><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option></select><label>Ingredients and portions (grams)</label><div id="items"></div><button class="light" type="button" id="add">＋ Add ingredient</button><p class="hint" id="message" role="status"></p><div id="estimate"></div><p class="hint">Estimates use USDA SR Legacy values per 100 g. Confirm edible weights and include cooking oil separately.</p><button>Save meal</button></form>');
$('#name').value=m.name||'';$('#date').value=m.date||day();$('#date').max=day();$('#type').value=m.type||'Lunch';
function estimate(){let t=totals(draft);$('#estimate').innerHTML='<strong>Estimated nutrition</strong><p>'+labels.map((n,i)=>n+' '+fmt(t[i],i)+' '+units[i]).join(' · ')+'</p>'+[...new Set(draft.map(it=>it.food))].map(id=>'<a target="_blank" rel="noopener" href="https://fdc.nal.usda.gov/food-details/'+id+'/nutrients">'+FOODS[id].name+' source</a>').join(' · ')}
function draw(){ $('#items').innerHTML=draft.map((it,j)=>'<div class="item"><select aria-label="Ingredient '+(j+1)+'">'+Object.entries(FOODS).map(([id,f])=>'<option value="'+id+'" '+(id===it.food?'selected':'')+'>'+f.name+'</option>').join('')+'</select><input aria-label="Grams for ingredient '+(j+1)+'" type="number" min="1" max="5000" required value="'+it.g+'"><button type="button" aria-label="Remove ingredient">×</button></div>').join('');
document.querySelectorAll('.item').forEach((row,j)=>{row.children[0].onchange=e=>{draft[j].food=e.target.value;estimate()};row.children[1].oninput=e=>{draft[j].g=Number(e.target.value);estimate()};row.children[2].onclick=()=>{draft.splice(j,1);draw()}});estimate()}
attachScanner(draw);
$('#match').onclick=()=>{let words=$('#name').value.toLowerCase().split(/[^a-z]+/);let matches=Object.entries(aliases).filter(([id,names])=>names.some(n=>words.includes(n))&&!draft.some(it=>it.food===id));draft.push(...matches.map(([food])=>({food,g:100})));$('#message').textContent=matches.length?'Suggested 100 g per matched ingredient. Adjust each portion below.':'No new matches. Choose an ingredient manually.';draw()};
$('#add').onclick=()=>{draft.push({food:'168878',g:100});draw()};
$('#mealForm').onsubmit=async e=>{e.preventDefault();if(!draft.length){$('#message').textContent='Add at least one ingredient.';return}let meal={id:m.id||Date.now().toString(36),name:$('#name').value.trim(),date:$('#date').value,type:$('#type').value,items:draft.map(it=>({...it}))};if(!meal.name)return;state.meals=state.meals.filter(x=>x.id!==meal.id).concat(meal);if(await save())$('#modal').close();render()};draw()}
document.addEventListener('click',async e=>{let b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-log'))editor();if(b.dataset.delete && confirm('Delete this meal from your journal?')){state.meals=state.meals.filter(m=>m.id!==b.dataset.delete);await save();render()}if(b.dataset.edit)editor(state.meals.find(m=>m.id===b.dataset.edit));if(b.dataset.recipe!==undefined)editor(recipes[Number(b.dataset.recipe)]);if(b.dataset.shop!==undefined){state.shopping.push(Number(b.dataset.shop));await save();render()}if(b.id==='clearShop'){state.shopping=[];await save();render()}});
$('#preferences').onclick=prefs;$('#close').onclick=()=>$('#modal').close();window.addEventListener('hashchange',render);startAccount();
