
const MODEL_WEIGHTS = [-0.012009227552023294, -0.0003710378188955079, -0.00011691839165920917, -0.002539848403609356, -0.00017022669087623246, -3.3642591382021913e-06];
const MODEL_INTERCEPT = -0.00011926261115380924;

function sigmoid(x){return 1/(1+Math.exp(-x));}

function predictRisk(record){
  const features = [
    Number(record.ecoli_mpn_100ml||0),
    Number(record.turbidity_NTU||0),
    Number(record.chlorine_ppm||0),
    Number(record.rainfall_24h_mm||0),
    Number(record.cases||0),
    Number(record.population||0)
  ];
  let lin = MODEL_INTERCEPT;
  for(let i=0;i<features.length;i++) lin += features[i]*MODEL_WEIGHTS[i];
  const prob = sigmoid(lin);
  const score = Math.round(prob*100);
  const category = score>=70? 'High':(score>=35? 'Medium':'Low');
  return {score,prob,category};
}

if(typeof window!=='undefined') window.predictRisk=predictRisk;
if(typeof module!=='undefined') module.exports={predictRisk};
