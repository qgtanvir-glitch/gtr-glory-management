const fs=require("fs");
const vm=require("vm");
for(const file of ["public/index.html","public/admin.html"]){
  const html=fs.readFileSync(file,"utf8");
  const blocks=[...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
  for(let i=0;i<blocks.length;i++){
    const source=blocks[i][1].trim();
    if(!source)continue;
    try{new vm.Script(source,{filename:file+"#script-"+(i+1)});}
    catch(error){console.error(file+" inline script "+(i+1)+": "+error.message);process.exitCode=1;}
  }
}
if(!process.exitCode)console.log("Inline JavaScript syntax checks passed.");
