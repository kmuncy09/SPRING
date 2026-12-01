// SPRING AI provider pool. Every role tries provider #1, then provider #2.
// Role-specific overrides remain supported; if absent, MAIN_AI_* is used.
function readPair(prefix, n){
  const base=process.env[`${prefix}_${n}_BASE_URL`];
  const key=process.env[`${prefix}_${n}_API_KEY`];
  const model=process.env[`${prefix}_${n}_MODEL`];
  return base&&key&&model?{name:`${prefix}_${n}`,baseUrl:base,apiKey:key,model}:null;
}
function roleProviders(role){
  const out=[];
  for(let n=1;n<=2;n++){
    const direct=readPair(role,n); if(direct) out.push(direct);
  }
  if(out.length)return out;
  for(let n=1;n<=2;n++){const main=readPair('MAIN_AI',n);if(main)out.push(main)}
  return out;
}
module.exports={roleProviders};
