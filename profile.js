// FRONT ZÉRO — player profile (credits, xp, owned and equipped items, attachments), persisted in localStorage key 'frontzero'.
// Loadout: data.primary (slot 0), data.secondary (slot 1), data.gear (slot 2). Free items (price 0) are always owned.
// Progression: the player level (1 per 1000 XP) unlocks attachments and equipment. TEST_UNLOCK_ALL (data.js) lifts every lock.
// [no-p2w] NO PAY-TO-WIN (owner, 01/12): every weapon is free for everyone from the start; accessories and equipment are free at their level (earned by
// playing) or bought EARLIER with credits (attBuy / gxBuy; never Éclats). Real money never reaches an advantage: the paid pass track gives no credits.
// The weapons a save « owned » stay in it (real.weapons) and change nothing. Does not depend on TEST_UNLOCK_ALL.
import {WEAPONS,OUTFITS,CLASSES,RANKS,TEST_UNLOCK_ALL,WEAPON_LEVELS} from './data.js?v=rc10.22';
import {sanitize,applyAttachments,attUnlocked,rewardsAt,nextReward,levelOfXp,ATTACHMENTS,migrateAtt,legacyOnly,attPrice,ATT_DATA_V} from './attachments.js?v=rc10.22';
import './gear-data.js?v=rc10.22';
import {cleanCos,outfitPrice,currencyOf} from './cosmetics.js?v=rc10.22';
import {attachLedger} from './shop-ledger.js?v=rc10.22';
const GX=globalThis.FZGearData;
const KEY='frontzero',DEF={cr:500,xp:0,ec:0,weapons:['ar','p9','frag'],outfits:['desert'],primary:'ar',secondary:'p9',gear:'frag',outfit:'desert',cls:'assaut',name:''};
const LISTS={weapon:WEAPONS,outfit:OUTFITS,class:CLASSES};
const SLOT_KEY=['primary','secondary','gear'],SLOT_DEF=['ar','p9','frag'];
const isMap=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
export function createProfile(){
 const subs=new Set();let d={...DEF};
 try{const raw=JSON.parse(localStorage.getItem(KEY)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))d={...DEF,...raw}}catch{}
 const has=(list,id)=>list.some(x=>x.id===id),arr=a=>Array.isArray(a)?a:[];
 d.cr=Math.max(0,Math.floor(+d.cr||0));d.xp=Math.max(0,Math.floor(+d.xp||0));
 d.nb=d.nb===undefined?(d.xp>0?10:0):Math.max(0,Math.min(10,Math.floor(+d.nb||0)));       // [eco2] new-recruit boost: boosted matches done (first 10 pay x2), synced with the account; a save that already had XP before this field is a veteran: no boost
 d.ec=Math.max(0,Math.min(1e9,Math.floor(+d.ec||0)));       // [eclats] premium currency: LOCAL balance, never part of the account sync (see eclats.js)
 d.weapons=[...new Set([...arr(d.weapons).filter(i=>has(WEAPONS,i)),...WEAPONS.filter(w=>w.price===0).map(w=>w.id)])];       // what the save bought before [no-p2w] (kept as real.weapons below)
 d.outfits=[...new Set([...arr(d.outfits).filter(i=>has(OUTFITS,i)),...OUTFITS.filter(o=>o.price===0).map(o=>o.id)])];
 // Saves older than the attachments have none of these fields; everything else in the save is left as it is.
 {const a={},old=isMap(d.att)?d.att:{};for(const id of Object.keys(old)){if(!has(WEAPONS,id))continue;const l=migrateAtt(id,old[id]);if(l.length)a[id]=l}d.att=a;       // [attach2] retired ids replaced (the fast magazine is now the long one)
  // [attach2] accessories bought with credits. Migration, once: whoever had a magazine accessory (fitted, or unlocked at level 9) owns the single long magazine.
  d.attOwned=[...new Set(arr(d.attOwned).filter(i=>attPrice(i)>0))];
  if(!(d.attV>=ATT_DATA_V)){const hadMag=Object.values(old).some(l=>Array.isArray(l)&&l.some(i=>i==='ext'||i==='fast'));if((hadMag||levelOfXp(d.xp)>=9)&&!d.attOwned.includes('ext'))d.attOwned.push('ext');d.attV=ATT_DATA_V}
  const m={};if(isMap(d.wstats))for(const id of Object.keys(d.wstats)){if(!has(WEAPONS,id)||!isMap(d.wstats[id]))continue;const s=d.wstats[id];m[id]={xp:Math.max(0,Math.floor(+s.xp||0)),kills:Math.max(0,Math.floor(+s.kills||0)),heads:Math.max(0,Math.floor(+s.heads||0)),wins:Math.max(0,Math.floor(+s.wins||0))}}d.wstats=m;
  // An old save does not replay the rewards of levels it already had.
  const lv=levelOfXp(d.xp);d.seenLevel=Number.isInteger(d.seenLevel)&&d.seenLevel>=1&&d.seenLevel<=lv?d.seenLevel:lv}
 // What the player really bought is kept apart, so the test unlock never ends up in the save.
 const real={weapons:d.weapons.slice(),outfits:d.outfits.slice()};
 d.weapons=WEAPONS.map(w=>w.id);       // [no-p2w] every weapon, for everyone, test mode or not
 if(TEST_UNLOCK_ALL){d.outfits=OUTFITS.map(o=>o.id)}
 SLOT_KEY.forEach((k,slot)=>{const w=WEAPONS.find(x=>x.id===d[k]);if(!w||w.slot!==slot||!d.weapons.includes(d[k]))d[k]=SLOT_DEF[slot]});
 // Equipment slots. An old save has none: the frag stays the lethal item, the free tactical and medical items fill the other two.
 d.gx=GX.cleanLoadout(d.gx);d.gxOwned=[...new Set(arr(d.gxOwned).filter(i=>GX.isLive(i)))];
 d.cos=cleanCos(d.cos);       // shop: finishes, special outfits, equipped finish per weapon. An old save simply starts with none.
 if(!d.outfits.includes(d.outfit))d.outfit='desert';if(!has(CLASSES,d.cls))d.cls='assaut';
 const clean=n=>String(n||'').replace(/[<>&"'`]/g,'').slice(0,16);d.name=clean(d.name);
 const emit=()=>subs.forEach(f=>{try{f(d)}catch{}});
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(TEST_UNLOCK_ALL?{...d,weapons:real.weapons,outfits:real.outfits}:{...d,weapons:real.weapons}))}catch{}emit()};       // [no-p2w] the save keeps only the weapons it had (all are free anyway)
 const owned=type=>type==='weapon'?d.weapons:type==='outfit'?d.outfits:null;
 const lvl=()=>levelOfXp(d.xp);
 const p={
  data:d,save,
  get level(){return lvl()},
  get rank(){return RANKS[Math.min(this.level-1,RANKS.length-1)]},
  /** type: 'weapon' | 'outfit' | 'class' */
  owns(type,id){return type==='class'||type==='weapon'?has(LISTS[type],id):!!owned(type)?.includes(id)},       // [no-p2w] a weapon: any known one
  /** [no-p2w] No level to reach for a weapon any more: all are open from the start (WEAPON_LEVELS stays in data.js, unused here). */
  weaponLevel(id){return 1},
  levelOk(type,id){return true},
  canBuy(type,id){const it=LISTS[type]?.find(x=>x.id===id);return !!it&&type!=='class'&&type!=='weapon'&&!p.owns(type,id)&&!(type==='outfit'&&it.price>0&&currencyOf(outfitPrice(it))==='eclats')&&d.cr>=it.price&&p.levelOk(type,id)},       // [eclats] an epic or legendary outfit is bought in the shop with Éclats, never with credits here
  buy(type,id){p.sync();if(!p.canBuy(type,id))return false;d.cr-=LISTS[type].find(x=>x.id===id).price;owned(type).push(id);if(TEST_UNLOCK_ALL&&real[type+'s']&&!real[type+'s'].includes(id))real[type+'s'].push(id);save();return true},
  /** Equipping a weapon puts it in the slot it belongs to (primary, secondary or gear). */
  equip(type,id){if(!p.owns(type,id))return false;if(type==='weapon'){const w=WEAPONS.find(x=>x.id===id);if(!w||!SLOT_KEY[w.slot])return false;d[SLOT_KEY[w.slot]]=id}else if(type==='outfit'){d.outfit=id;d.cos.outfit=null}else d.cls=id;save();return true},
  /** true when the item is the one currently equipped in its slot */
  equipped(type,id){if(type==='weapon')return d.primary===id||d.secondary===id||d.gear===id;return type==='outfit'?d.outfit===id:d.cls===id},
  award(cr,xp,ec){p.sync();d.cr+=Math.max(0,Math.floor(cr||0));d.xp+=Math.max(0,Math.floor(xp||0));if(ec)d.ec=Math.min(1e9,d.ec+Math.max(0,Math.floor(ec)));save()},
  setName(n){d.name=clean(n);save()},
  /* ---------- equipment slots (gear-data.js) ---------- */
  /** [no-p2w] Equipment: free once its level is reached, or bought earlier with credits (gxOwned). */
  gxOwns(id){const it=GX.ITEMS[id];return !!it&&GX.isLive(id)&&(TEST_UNLOCK_ALL||it.price===0||lvl()>=it.level||d.gxOwned.includes(id))},
  gxLevelOk(id){const it=GX.ITEMS[id];return !!it&&(TEST_UNLOCK_ALL||lvl()>=it.level)},
  gxBuy(id){p.sync();const it=GX.ITEMS[id];if(TEST_UNLOCK_ALL||!it||!GX.isLive(id)||p.gxOwns(id)||!(it.price>0)||d.cr<it.price)return false;d.cr-=it.price;d.gxOwned.push(id);save();return true},       // [no-p2w] before its level, credits only
  gxEquip(id){const it=GX.ITEMS[id];if(!it||!p.gxOwns(id))return false;d.gx[it.slot]=id;save();return true},
  /* ---------- attachments ---------- */
  attUnlocked(id){return attUnlocked(id,lvl())},
  /** [no-p2w] An accessory is yours once its level is reached (free), or bought earlier with credits (attOwned), or in test mode. */
  attOwns(id){return !!ATTACHMENTS[id]&&(TEST_UNLOCK_ALL||lvl()>=ATTACHMENTS[id].lvl||d.attOwned.includes(id))},
  attUsable(id){return p.attOwns(id)},       // [no-p2w] bought early = usable before its level
  /** [no-p2w] Buys an accessory BEFORE its level, with credits only (at its level it is free; never Éclats; never in test mode). */
  attBuy(id){p.sync();const c=attPrice(id);if(TEST_UNLOCK_ALL||!c||p.attOwns(id)||d.cr<c)return false;d.cr-=c;d.attOwned.push(id);save();return true},
  /** What is mounted on this weapon and usable at the current level (a locked item stays in the save, it just does not apply). */
  attOf(wid){const l=d.att[wid];return l?l.filter(i=>p.attUsable(i)):[]},
  /** The weapon definition with this player's attachments applied. legacy: only what a server older than the second wave knows. */
  armed(def,legacy){return def?applyAttachments(def,legacy?legacyOnly(p.attOf(def.id)):p.attOf(def.id)):def},
  /** Mounts an attachment (replaces the one in its slot), or empties a slot with id = null. */
  setAtt(wid,slot,id){
   if(id!==null&&(!ATTACHMENTS[id]||ATTACHMENTS[id].slot!==slot||!p.attUsable(id)))return false;
   const cur=(d.att[wid]||[]).filter(i=>ATTACHMENTS[i].slot!==slot),next=sanitize(wid,id?[...cur,id]:cur);
   if(id&&!next.includes(id))return false;
   if(next.length)d.att[wid]=next;else delete d.att[wid];save();return true},
  /* ---------- per-weapon record (secondary track, unlocks nothing) ---------- */
  weaponStat(wid){return d.wstats[wid]||{xp:0,kills:0,heads:0,wins:0}},
  mastery(wid){return Math.floor(p.weaponStat(wid).xp/500)+1},
  /** Kills, headshots and wins of a match, in one save. */
  creditWeapons(map,winId){let any=false;for(const id of Object.keys(map||{})){if(!has(WEAPONS,id))continue;const m=map[id],s=d.wstats[id]||(d.wstats[id]={xp:0,kills:0,heads:0,wins:0}),k=Math.max(0,m.kills|0),h=Math.max(0,m.heads|0);s.kills+=k;s.heads+=h;s.xp+=k*50+h*25;any=true}
   if(winId&&has(WEAPONS,winId)){const s=d.wstats[winId]||(d.wstats[winId]={xp:0,kills:0,heads:0,wins:0});s.wins++;s.xp+=150;any=true}if(any)save()},
  /* ---------- level rewards ---------- */
  nextReward(){return nextReward(lvl())},
  /** Rewards of the levels reached since they were last shown: [{level, rewards}], oldest first. Marks them as seen. */
  takeRewards(){const now=lvl(),out=[];for(let l=d.seenLevel+1;l<=now;l++){const r=rewardsAt(l);if(r.length)out.push({level:l,rewards:r})}if(d.seenLevel!==now){d.seenLevel=now;save()}return out},
  /** subscribe to changes; returns an unsubscribe function */
  on(fn){subs.add(fn);return()=>subs.delete(fn)},
 };
 attachLedger(p,{key:KEY,data:d,real,save,emit,level:lvl,gear:()=>GX,extraOutfits:()=>globalThis.FZOutfitSets||[]});
 return p;
}
