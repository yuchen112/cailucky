const bridge=globalThis.Capacitor;
const native=bridge?.isNativePlatform?.();
const Filesystem=native?bridge.registerPlugin('Filesystem'):null;
const Share=native?bridge.registerPlugin('Share'):null;
export const App=native?bridge.registerPlugin('App'):null;

export async function shareBackup(data){
  if(!native)return false;
  const date=new Date().toISOString().replace(/[:.]/g,'-');
  const {uri}=await Filesystem.writeFile({
    path:'CxQ-Heartlight-Duel-'+date+'.json',
    directory:'CACHE',
    encoding:'utf8',
    data
  });
  await Share.share({title:'CxQ 心光對決備份',files:[uri]});
  return true;
}
