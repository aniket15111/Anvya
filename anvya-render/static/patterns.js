function targets(profile) {
  const activity = {Sedentary:1.2, Light:1.375, Moderate:1.55, High:1.725}[profile.activity];
  const complete = profile.age >= 18 && profile.weight > 0 && profile.height > 0 && activity && ['Female','Male'].includes(profile.equation);
  const resting = 10*profile.weight + 6.25*profile.height - 5*profile.age + (profile.equation === 'Male' ? 5 : -161);
  const estimated = complete && resting > 0;
  const energy = estimated ? Math.round(resting*activity) : 2000;
  const proteinShare = profile.goal === 'Prioritise protein' ? 0.20 : 0.15;
  return {estimated, values:[energy, Math.round(energy*proteinShare/4), Math.round(energy*(0.7-proteinShare)/4), Math.round(energy*0.3/9), Math.round(energy*14/1000)]};
}

function nutrientCards(intake) {
  const target = targets(state.profile);
  const span = period === 'Today' ? 1 : 7;
  return target.values.map((daily,i)=>{
    const goal = daily*span, delta = goal-intake[i];
    return '<article class="card"><h3>'+labels[i]+'</h3><p><b>'+fmt(intake[i],i)+'</b> / '+goal+' '+units[i]+'</p><progress aria-label="'+labels[i]+' progress" max="'+goal+'" value="'+Math.min(goal,intake[i])+'"></progress><small>'+fmt(Math.abs(delta),i)+' '+units[i]+(delta>=0?' remaining':' above target')+'</small></article>';
  }).join('');
}

function weeklyPattern(){
  const meals=state.meals.filter(m=>m.date>=day(-6)&&m.date<=day());
  const days=new Set(meals.map(m=>m.date)).size;
  const items=meals.flatMap(m=>m.items);
  const intake=totals(items);
  const foods=new Map();
  for(const it of items)foods.set(it.food,(foods.get(it.food)||0)+1);
  const goals=targets(state.profile).values;
  return {days,foods,protein:intake[1]/(days||1),fibre:intake[4]/(days||1),goals};
}

function rankedRecipes(){
  const pattern=weeklyPattern();
  const candidates=recipes.filter(eligible);
  function score(r){
    if(!pattern.days || state.profile.goal==='Plan affordable meals')return -r.cost;
    const values=totals(r.items);
    const variety=r.items.filter(it=>!pattern.foods.has(it.food)).length/r.items.length;
    return Math.max(0,1-pattern.protein/pattern.goals[1])*values[1]/pattern.goals[1]
      +Math.max(0,1-pattern.fibre/pattern.goals[4])*values[4]/pattern.goals[4]
      +variety*(state.profile.goal==='Explore dietary variety'?1:0.15);
  }
  return candidates.sort((a,b)=>score(b)-score(a)||a.cost-b.cost);
}

function insights(){
  const p=weeklyPattern();
  if(!p.days)return '<p>Log a meal to start tracking protein, fibre and food variety.</p>';
  const common=[...p.foods].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id])=>FOODS[id].name).join(', ');
  const idea=rankedRecipes()[0];
  return '<p><b>'+p.days+' of 7 days logged</b> · '+p.foods.size+' different ingredients.</p><p>Frequently logged: '+esc(common)+'.</p><p>Per logged day: <b>'+fmt(p.protein,1)+' g protein</b> and <b>'+fmt(p.fibre,4)+' g fibre</b>.</p>'+
    (p.days<3?'<p>Log at least three days to compare your pattern with your targets.</p>':'<p>Average logged protein is '+Math.round(100*p.protein/p.goals[1])+'% of your target and fibre is '+Math.round(100*p.fibre/p.goals[4])+'%. Missing meals can affect these averages.</p>'+
    (idea?'<p>For your next meal, try <b>'+idea.name+'</b> for '+fmt(totals(idea.items)[1],1)+' g protein and '+fmt(totals(idea.items)[4],4)+' g fibre within your meal budget.</p>':''));
}
