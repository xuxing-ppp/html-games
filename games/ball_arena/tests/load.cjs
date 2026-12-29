const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.join(__dirname,'..');
function load(){
 const sandbox=vm.createContext({console,performance});
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'original-scripts.json'),'utf8'));
 for(const script of [...original,'web/characters.js','web/roster-expansion.js','web/tags.js','web/descriptions.js','web/model.js','web/mechanisms.js','web/forge.js','web/forge-board.js','web/league.js','web/tournament-core.js','web/tournament.js'])vm.runInContext(fs.readFileSync(path.join(base,script),'utf8'),sandbox,{filename:script});
 return sandbox;
}
module.exports={load};
