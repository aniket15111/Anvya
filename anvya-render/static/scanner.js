let classifierPromise;
async function scanPhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Choose a JPG, PNG or WebP file smaller than 10 MB.');
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  if(!classifierPromise){
    classifierPromise=import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js').then(({env,pipeline})=>{
      env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
      return pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32');
    }).catch(error=>{classifierPromise=null;throw error});
  }
  const classifier=await classifierPromise;
  const options=[...Object.values(FOODS).map(f=>f.name),...recipes.map(r=>r.name),'a different food or a non-food object'];
  const results=await classifier(canvas.toDataURL('image/jpeg'),options);
  return results.slice(0,3).filter(r=>r.label!==options.at(-1));
}
function attachScanner(draw){
  const file=$('#photo'), button=$('#scan'), output=$('#scanOutput');
  button.onclick=async()=>{
    if(!file.files.length){output.textContent='Choose a food photo first.';return}
    button.disabled=true;output.textContent='Loading the vision model and analysing your photo…';
    try{
      const results=await scanPhoto(file.files[0]);
      output.textContent='Possible matches. Choose one to add estimated portions, then correct the grams.';
      for(const result of results){
        const choice=document.createElement('button');choice.type='button';choice.className='light';choice.textContent=result.label;
        choice.onclick=()=>{
          const recipe=recipes.find(r=>r.name===result.label);
          const food=Object.keys(FOODS).find(id=>FOODS[id].name===result.label);
          draft.push(...(recipe?recipe.items.map(i=>({...i})):[{food,g:100}]));
          if(!$('#name').value)$('#name').value=result.label;
          output.textContent='Review ingredients and grams below. Starting portions are assumptions.';draw();
        };
        output.append(choice);
      }
    }catch(error){output.textContent='Scan unavailable. Check the image and internet connection, or add ingredients manually.'}
    finally{button.disabled=false}
  };
}
