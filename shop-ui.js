// FRONT ZÉRO — the shop: weapons, equipment, finishes, outfits and sets, each sold separately for credits, with one large 3D preview.
// Loaded on demand from menu.js. The preview draws with the game's WebGL context into an offscreen target (no second context) and is released on close or when a match loads.
// No payment code, provider, link or real-money button exists here. No random boxes.
// [no-p2w] NO PAY-TO-WIN (owner, 01/12): the shop sells cosmetics only (finishes, outfits, their sets). The weapons and equipment tabs are gone: every weapon is
// free for everyone, equipment and accessories are earned by level (ARSENAL in the menu). The legend says so on every tab.
import * as THREE from 'three';
import { WEAPONS, WEAPON_CATS, OUTFITS, TEST_UNLOCK_ALL } from './data.js?v=rc10.23';
import { FINISHES, FINISH_GROUPS, rarityOf, finishById, finishName, pickLang, creditsOf, amountOf, currencyOf, outfitPrice, outfitRarity, buildSets, weeklyRotation, notSold, EXCLUSIVE_TEXT, exclusiveLabel } from './cosmetics.js?v=rc10.23';
import { MELEE_IDS, MELEE_BASE, meleeById, meleeName, meleeCatalogue } from './melee-skins.js?v=rc10.23';       // [armes-1p] the « Mêlée » tab: looks for the base knife
/* [champion-s1] exclusive rewards of the living front (never sold): a lock and « Exclusif — récompense du Front vivant, saison N » until owned */
const LOCK_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.2 5.2V3.9a2.8 2.8 0 0 1 5.6 0v1.3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2" y="5.2" width="8" height="5.6" rx="1" fill="currentColor"/></svg>';
const lockEl = () => { const s = document.createElement('span'); s.style.display = 'inline-flex'; s.innerHTML = LOCK_SVG; return s.firstChild; };
import * as EC from './eclats.js?v=rc10.23';       // [eclats] premium currency: icon, texts, packs screen
import { drawSwatch, finishTexture, prepareFinishes, soldierFinish } from './weapon-skins.js?v=rc10.23';
import { createWeaponPreview } from './guns.js?v=rc10.23';
import { createShots, aim, dip, studios, attachShotControls, stillWanted, createReadback, fitCanvas, watchShape } from './preview-shots.js?v=rc10.23';
import { createSoldier, outfitHook } from './soldier.js?v=rc10.23';
import { gearMaterial, gearModel, GEAR_MODEL_IDS } from './gear-models.js?v=rc10.23';
import './gear-data.js?v=rc10.23';

const GX = globalThis.FZGearData;
const CSS = `
.fzs{--bg:#0c0e0a;--pan:#151812;--pan2:#1c2018;--line:rgba(201,185,143,.17);--line2:rgba(201,185,143,.36);--sand:#d8c9a3;--dim:#a29e88;--white:#f4ecd8;--amber:#e8a628;--red:#e8664a;--green:#8fc46a;
position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;min-width:0;background:radial-gradient(120% 90% at 78% 0,#1d2118 0,#10130d 46%,var(--bg) 100%);color:var(--sand);font:16px/1.3 'Barlow Condensed','Arial Narrow',Arial,sans-serif;-webkit-font-smoothing:antialiased}
.fzs *{box-sizing:border-box}.fzs button{font:inherit;color:inherit}
.fzs :focus-visible{outline:2px solid var(--amber);outline-offset:1px}
.fzs-top{flex:none;display:flex;align-items:center;gap:14px 20px;padding:12px 22px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.fzs-top h2{margin:0;font-size:29px;line-height:1;font-weight:800;letter-spacing:.09em;color:var(--white)}.fzs-top h2 i{font-style:normal;color:var(--amber)}
.fzs-tabs{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}.fzs-tabs::-webkit-scrollbar{display:none}
.fzs-tab{flex:none;min-height:42px;padding:0 15px;background:none;border:0;border-bottom:3px solid transparent;font-size:17px!important;font-weight:700!important;letter-spacing:.06em;text-transform:uppercase;color:var(--dim)!important;cursor:pointer}
.fzs-tab:hover{color:var(--white)!important}.fzs-tab[aria-selected=true]{color:var(--white)!important;border-bottom-color:var(--amber)}
.fzs-bal{display:flex;align-items:center;gap:14px;margin-left:auto}
.fzs-cr{display:flex;flex-direction:column;align-items:flex-end;line-height:1.05}.fzs-cr small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}.fzs-cr b{font-size:24px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}
.fzs-lvl{padding:4px 9px;border:1px solid var(--line2);font-weight:700;color:var(--white);white-space:nowrap}
.fzs-back{min-height:42px;padding:0 18px;background:var(--pan2);border:1px solid var(--line2);font-weight:700!important;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}.fzs-back:hover{background:#2a2f24}
.fzs-test{flex:none;padding:5px 22px;background:rgba(232,166,40,.1);border-bottom:1px solid rgba(232,166,40,.3);color:#efd9a8;font-size:15px}.fzs-test b{color:var(--amber);letter-spacing:.08em}
.fzs-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(380px,min(44vw,720px))}
.fzs-list{min-width:0;min-height:0;overflow-y:auto;padding:14px 18px 26px 22px;scrollbar-color:#3c4133 transparent}
.fzs-filters{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.fzs-chip{min-height:34px;padding:0 12px;background:var(--pan);border:1px solid var(--line);font-size:15px!important;font-weight:600!important;color:var(--dim)!important;cursor:pointer;white-space:nowrap}
.fzs-chip:hover{border-color:var(--line2);color:var(--white)!important}.fzs-chip[aria-pressed=true]{background:rgba(232,166,40,.14);border-color:var(--amber);color:var(--white)!important}
.fzs-sep{width:1px;background:var(--line);margin:3px 4px}
.fzs-filters{flex-direction:column;flex-wrap:nowrap;gap:9px}.fzs-frow{display:flex;align-items:flex-start;gap:6px}.fzs-chips{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.fzs-flabel{flex:none;min-width:96px;line-height:34px;font-size:12.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}.fzs-seg{display:inline-flex;border:1px solid var(--line2);background:rgba(0,0,0,.3)}
.fzs-seg button{min-height:34px;padding:0 16px;background:none;border:0;border-left:1px solid var(--line);font-size:15px!important;font-weight:700!important;color:var(--dim)!important;cursor:pointer;white-space:nowrap}
.fzs-seg button:first-child{border-left:0}.fzs-seg button:hover{color:var(--white)!important;background:rgba(255,255,255,.04)}.fzs-seg button[aria-pressed=true]{background:var(--amber);color:#17140a!important}
.fzs-count{margin-left:auto;padding-left:8px;font-size:14px;color:var(--dim);white-space:nowrap}
.fzs-list .fzs-empty{display:flex;flex-direction:column;align-items:center;gap:14px;padding:36px 12px}.fzs-empty p{margin:0;max-width:46ch;font-size:16.5px;line-height:1.35;color:var(--white)}
.fzs-reset{min-height:40px;padding:0 22px;background:rgba(232,166,40,.12);border:1px solid var(--amber);font-size:15px!important;font-weight:700!important;letter-spacing:.08em;text-transform:uppercase;color:var(--white)!important;cursor:pointer}.fzs-reset:hover{background:rgba(232,166,40,.24)}
@media (pointer:coarse){.fzs-seg button,.fzs-chip,.fzs-reset{min-height:44px}}
@media (max-width:820px){.fzs-frow{flex-direction:column;align-items:stretch;gap:5px}.fzs-flabel{line-height:1.2}.fzs-frow.is-cat .fzs-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px 2px}.fzs-frow.is-cat .fzs-chips::-webkit-scrollbar{display:none}.fzs-chips .fzs-chip{flex:none}.fzs-seg{flex:1 1 100%}.fzs-seg button{flex:1;padding:0 8px}.fzs-count{margin-left:0;padding-left:0}}
.fzs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:9px}
.fzs-card{position:relative;display:flex;flex-direction:column;min-width:0;padding:0;text-align:left;background:var(--pan);border:1px solid var(--line);border-left:3px solid var(--r,#6c7264);cursor:pointer;transition:background .12s,border-color .12s,transform .12s}
.fzs-card:hover{background:var(--pan2);transform:translateY(-1px)}.fzs-card[aria-pressed=true]{background:#262a1e;border-color:var(--amber);border-left-color:var(--r,var(--amber));box-shadow:inset 0 0 0 1px rgba(232,166,40,.45)}
.fzs-pic{position:relative;display:block;width:100%;aspect-ratio:2/1;overflow:hidden;background:linear-gradient(180deg,#22261d,#171a14)}
.fzs-pic img{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);object-fit:contain}
.fzs-pic img.fzs-fin{inset:0;width:100%;height:100%;object-fit:cover}
.fzs-week{display:flex;justify-content:space-between;align-items:flex-end;gap:6px 14px;flex-wrap:wrap;margin:0 0 12px;padding:10px 12px;background:linear-gradient(90deg,rgba(232,166,40,.14),rgba(232,166,40,0));border-left:3px solid var(--amber)}
.fzs-week h3{margin:0;font-size:24px;line-height:1.05;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--white)}.fzs-week p{margin:3px 0 0;font-size:14.5px;color:var(--dim)}
.fzs-cd{font-size:17px;font-weight:700;color:var(--amber);font-variant-numeric:tabular-nums;white-space:nowrap}
.fzs-card.feat{grid-column:span 2}.fzs-card.feat .fzs-name{font-size:22px}
.fzs-flag{position:absolute;left:0;top:0;z-index:2;padding:2px 9px;background:var(--amber);color:#17140a;font-size:12.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
.fzs-lim{position:absolute;right:6px;bottom:8px;z-index:2;padding:0 6px;background:rgba(10,12,8,.85);border:1px solid var(--amber);color:var(--amber);font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
.fzs-ec{display:flex;flex-direction:column;align-items:flex-end;line-height:1.05}.fzs-ec small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}.fzs-ec b{display:flex;align-items:center;gap:6px;font-size:24px;font-weight:800;color:var(--amber);font-variant-numeric:tabular-nums}
.fzs-ecplus{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0;border:1px solid var(--amber);background:rgba(240,174,46,.14);color:var(--amber);font-size:22px;font-weight:800;line-height:1;cursor:pointer}.fzs-ecplus:hover{background:rgba(240,174,46,.3)}
.fzs-getec{margin-top:2px}
@media (max-width:1500px){.fzs-bal{gap:9px}.fzs-cr b,.fzs-ec b{font-size:21px}.fzs-tab{padding:0 11px}}
.fzs-new{position:absolute;left:6px;bottom:8px;z-index:2;padding:0 6px;background:rgba(10,12,8,.85);border:1px solid var(--green);color:var(--green);font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.fzs-price.fzs-pass,.fzs-pass{color:#9fc0e8}
.fzs-acc{position:absolute;left:0;right:0;bottom:0;height:4px;z-index:1}
.fzs-pic canvas{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.fzs-sw{position:absolute;inset:0;display:flex}.fzs-sw i{flex:1}
.fzs-info{display:flex;flex-direction:column;gap:1px;padding:6px 9px 7px}
.fzs-name{font-size:17px;font-weight:700;line-height:1.12;color:var(--white);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzs-sub{font-size:13.5px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fzs-row{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:3px;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.fzs-price{color:var(--amber);white-space:nowrap}.fzs-price.is-short{color:var(--red)}
.fzs-state{font-size:12.5px;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap;color:var(--dim)}.fzs-state.own{color:var(--green)}.fzs-state.on{color:#14170f;background:var(--amber);padding:0 5px}.fzs-state.lock{color:var(--red)}
.fzs-mark{position:absolute;top:4px;right:4px;z-index:1;padding:0 4px;background:rgba(10,12,8,.82);border:1px solid rgba(232,166,40,.5);color:var(--amber);font-size:11px;font-weight:700;letter-spacing:.08em}
.fzs-empty{padding:30px 10px;text-align:center;color:var(--dim)}
.fzs-detail{min-width:0;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding:14px 22px 22px 16px;border-left:1px solid var(--line);background:rgba(13,15,11,.5)}
.fzs-view{position:relative;flex:none;width:100%;aspect-ratio:16/10;max-height:56vh;background:radial-gradient(90% 80% at 50% 42%,#2a2e25,#121410);border:1px solid var(--line2);overflow:hidden}
.fzs-view::before,.fzs-view::after{content:"";position:absolute;width:18px;height:18px;border:2px solid var(--amber);z-index:2;pointer-events:none}.fzs-view::before{left:6px;top:6px;border-right:0;border-bottom:0}.fzs-view::after{right:6px;bottom:6px;border-left:0;border-top:0}
.fzs-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;cursor:grab;touch-action:pan-y;opacity:0;transition:opacity .16s}.fzs-view canvas.is-on{opacity:1}.fzs-view canvas:active{cursor:grabbing}
.fzs-view img{position:absolute;inset:8%;width:84%;height:84%;object-fit:contain}
.fzs-hint{position:absolute;left:12px;bottom:7px;z-index:2;font-size:13px;color:var(--dim);pointer-events:none}
.fzs-rar{display:inline-block;padding:1px 8px;border:1px solid var(--r);color:var(--r);font-size:13.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase}
.fzs-dhead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.fzs-dhead h3{margin:2px 0 0;font-size:29px;line-height:1.02;font-weight:800;color:var(--white)}
.fzs-dprice{flex:none;text-align:right;font-size:26px;font-weight:800;line-height:1;color:var(--amber);font-variant-numeric:tabular-nums}.fzs-dprice small{display:block;margin-top:3px;font-size:13px;font-weight:600;color:var(--dim)}.fzs-dprice s{display:block;font-size:15px;font-weight:600;color:var(--dim)}
.fzs-desc{margin:0;color:var(--sand);font-size:16px}.fzs-parts{display:flex;flex-direction:column;gap:3px;margin:0;padding:0;list-style:none;font-size:15.5px}.fzs-parts li{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid var(--line)}.fzs-parts span:last-child{color:var(--dim);font-variant-numeric:tabular-nums}.fzs-parts .own{color:var(--green)}
.fzs-target{display:flex;align-items:center;gap:8px;font-size:15px;color:var(--dim)}.fzs-target select{flex:1;min-width:0;min-height:38px;padding:0 8px;background:var(--pan2);border:1px solid var(--line2);color:var(--white);font:inherit}
.fzs-acts{display:flex;gap:8px;flex-wrap:wrap}.fzs-btn{flex:1 1 150px;min-height:48px;padding:0 16px;background:var(--pan2);border:1px solid var(--line2);font-size:18px!important;font-weight:800!important;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}.fzs-btn:hover:not([disabled]){background:#2c3126}
.fzs-btn.pri{background:var(--amber);border-color:var(--amber);color:#17140a!important}.fzs-btn.pri:hover:not([disabled]){background:#f4bb49}.fzs-btn[disabled]{opacity:.55;cursor:not-allowed}.fzs-btn.done{background:rgba(143,196,106,.13);border-color:var(--green);color:var(--green)!important;opacity:1}
.fzs-why{margin:0;font-size:16px;font-weight:600;color:var(--red)}
.fzs-dlg{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,7,5,.72)}
.fzs-dbox{width:min(440px,100%);padding:18px 20px;background:#1a1d15;border:1px solid var(--amber);box-shadow:0 14px 44px rgba(0,0,0,.65)}.fzs-dbox h3{margin:0 0 8px;font-size:24px;font-weight:800;letter-spacing:.04em;color:var(--white);text-transform:uppercase}
.fzs-sum{display:grid;grid-template-columns:1fr auto;gap:3px 14px;margin:8px 0 14px;font-size:17px;font-variant-numeric:tabular-nums}.fzs-sum b{color:var(--white);text-align:right}.fzs-sum .tot{color:var(--amber)}
.fzs-toast{position:absolute;left:50%;bottom:20px;z-index:6;transform:translateX(-50%);max-width:calc(100% - 32px);padding:9px 16px;background:#20261a;border:1px solid var(--green);color:var(--white);font-weight:600;box-shadow:0 6px 22px rgba(0,0,0,.55)}.fzs-toast.bad{border-color:var(--red)}
@media (max-width:1180px){.fzs-tab{padding:0 10px;font-size:16px!important}.fzs-body{grid-template-columns:minmax(0,1fr) minmax(330px,42vw)}.fzs-grid{grid-template-columns:repeat(auto-fill,minmax(152px,1fr))}}
@media (max-width:820px){.fzs{overflow-y:auto;-webkit-overflow-scrolling:touch}.fzs-top{padding:8px 16px;gap:6px 10px}.fzs-top h2{font-size:23px}.fzs-tabs{order:5;flex:1 0 100%}.fzs-cr b{font-size:20px}.fzs-back{min-height:44px;padding:0 12px}.fzs-test{padding:4px 16px;font-size:14px}
.fzs-body{display:flex;flex-direction:column;flex:none;min-height:auto}.fzs-detail{order:-1;overflow:visible;padding:10px 16px;border-left:0;border-bottom:1px solid var(--line)}.fzs-view{max-height:40vh}.fzs-list{overflow:visible;padding:12px 16px 26px}.fzs-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.fzs-dhead h3{font-size:24px}.fzs-dprice{font-size:22px}.fzs-chip{min-height:40px}.fzs-filters{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-16px;padding-right:16px}.fzs-sep{flex:none}}
`;
/* [menus-0112] clearer shop: the week's band with a live countdown, sections, what each item is, the currency spelled out, pass items apart, a fuller confirmation */
const CSS2 = `
.fzs-wband{flex:none;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 28px;padding:12px 22px 12px 18px;border-bottom:1px solid var(--line);border-left:4px solid var(--amber);background:linear-gradient(90deg,rgba(232,166,40,.18),rgba(232,166,40,.05) 60%,rgba(0,0,0,0))}
.fzs-wband[hidden]{display:none}
.fzs-wl{display:grid;gap:3px;min-width:0;flex:1 1 380px}
.fzs-wl small{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--amber)}
.fzs-wmark{flex:none;width:10px;height:10px;background:var(--amber);transform:rotate(45deg)}
.fzs-wl h3{margin:0;font-size:24px;line-height:1.1;font-weight:800;letter-spacing:.03em;color:var(--white)}
.fzs-wl>p{margin:0;font-size:15px;color:var(--sand)}
.fzs-wr{display:grid;justify-items:end;gap:5px}
.fzs-wr>small{font-size:13px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:var(--dim)}
.fzs-clock{display:flex;align-items:baseline;flex-wrap:wrap;gap:3px;font-variant-numeric:tabular-nums}
.fzs-clock b{min-width:1.5em;padding:3px 6px;text-align:center;font-size:30px;font-weight:800;line-height:1;color:#17140a;background:linear-gradient(180deg,#ffc650,#e5a024);clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%)}
.fzs-clock i{margin:0 9px 0 3px;font-style:normal;font-size:15px;font-weight:700;color:var(--amber)}
.fzs-clock i:last-child{margin-right:0}
.fzs-legend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:2px 0 0;font-size:13.5px;color:var(--dim)}
.fzs-legend span{display:inline-flex;align-items:center;gap:5px}
.fzs-legend .fz-ec{font-size:15px}
.fzs-legend .fzs-fair{flex:1 1 100%;display:flex;align-items:center;gap:7px;color:var(--green);font-weight:600}.fzs-fair::before{content:"";flex:none;width:8px;height:8px;background:currentColor;transform:rotate(45deg)}
.fzs-lg-cr{font-size:16px;color:var(--amber)}
.fzs-lg-pass{padding:0 5px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9fc0e8;border:1px solid #9fc0e8}
.fzs-intro{display:grid;gap:5px;margin:0 0 12px;padding:9px 12px;border-left:3px solid var(--line2);background:rgba(255,255,255,.03)}
.fzs-intro>p{margin:0;font-size:15.5px;line-height:1.3;color:var(--sand)}
.fzs-sec{margin:0 0 16px}
.fzs-sech{display:flex;align-items:baseline;gap:10px;margin:2px 0 8px;font-size:14px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:var(--amber)}
.fzs-sech::before{content:"";align-self:center;width:8px;height:8px;background:currentColor;clip-path:polygon(0 0,100% 0,100% 100%)}
.fzs-sech small{font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:none;color:var(--dim)}
.fzs-sec.is-pass .fzs-sech{color:#9fc0e8}
.fzs-passmark{position:absolute;right:6px;top:6px;z-index:2;padding:0 6px;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#0f1a26;background:#9fc0e8}
.fzs-ownmark{position:absolute;right:6px;top:6px;z-index:2;display:grid;place-items:center;width:22px;height:22px;font-size:14px;font-weight:800;line-height:1;color:#10190a;background:var(--green);border-radius:50%}
.fzs-card.is-pass{border-left-color:#9fc0e8}
.fzs-sec.is-excl .fzs-sech,.fzs-excl{color:#ff8a9c}
.fzs-exclmark{position:absolute;right:6px;top:6px;z-index:2;display:inline-flex;align-items:center;gap:4px;padding:0 6px;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#fff3d2;background:linear-gradient(90deg,#ff3f5f,#a8183a);box-shadow:inset 0 -1px 0 #e8bf5a}
.fzs-exclmark svg,.fzs-excl svg{width:11px;height:11px;flex:none}
.fzs-card.is-excl{border-left-color:#ff3f5f}
.fzs-card.is-excl.is-locked .fzs-pic img{filter:saturate(.7) brightness(.72)}
.fzs-desc.fzs-excl{display:flex;gap:7px;align-items:flex-start}
.fzs-kind{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px}
.fzs-kind>b{font-size:13.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--sand)}
.fzs-mine{font-size:20px;color:var(--green)}
.fzs-dprice .fzs-curw{color:var(--amber);font-size:13.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.fzs-what{margin:0;font-size:15.5px;line-height:1.35;color:var(--sand)}
.fzs-inweek{display:flex;align-items:center;gap:8px;margin:0;font-size:14.5px;font-weight:600;color:var(--amber)}
.fzs-inweek i{flex:none;width:8px;height:8px;background:var(--amber);transform:rotate(45deg)}
.fzs-detail .fzs-acts{position:sticky;bottom:0;z-index:3;margin-top:auto;padding:12px 0 4px;background:linear-gradient(180deg,rgba(14,16,12,0),#0f110d 14px)}
.fzs-btn.fzs-buy{display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:1 1 240px;min-height:56px;font-size:20px!important}
.fzs-buy .fz-ecp{display:inline-flex;align-items:center;gap:4px}
.fzs-seepass{border-color:#9fc0e8!important;color:#cfe0f5!important}
.fzs-dwhat{display:grid;grid-template-columns:128px minmax(0,1fr);gap:12px;align-items:center;margin:4px 0 12px}
.fzs-dwhat .fzs-pic{border:1px solid var(--line2)}
.fzs-dwhat>div>b{display:block;margin-bottom:4px;font-size:21px;line-height:1.1;color:var(--white)}
.fzs-sum b .fz-ecp,.fzs-dbox .fzs-buyp .fz-ecp{display:inline-flex;align-items:center;gap:4px}
.fzs-btn[data-fid="shop:confirm"]{display:inline-flex;align-items:center;justify-content:center;gap:4px}
html.fzm-bar .fzs-top{min-height:0;padding-top:4px;padding-bottom:4px}
html.fzm-bar .fzs-top :is(h2,.fzs-bal){display:none!important}
html.fzm-bar .fzs:not(.is-sub) .fzs-back{display:none!important}
.fzs-sum .fzs-curw{font-size:13px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--amber)}
.fzs-dnote{margin:0 0 12px;font-size:14.5px;line-height:1.3;color:var(--dim)}
.fzs-dbox{width:min(500px,100%)}
@media (min-width:821px) and (max-height:820px){.fzs-view{max-height:30vh}.fzs-wband{padding-top:8px;padding-bottom:8px}.fzs-wl h3{font-size:21px}.fzs-clock b{font-size:25px}.fzs-wl>p:not(.fzs-legend){display:none}}
@media (max-width:820px){.fzs-wband{padding:10px 16px}.fzs-wr{justify-items:start}.fzs-clock b{font-size:24px}.fzs-wl h3{font-size:19px}.fzs-dwhat{grid-template-columns:96px minmax(0,1fr)}.fzs-btn.fzs-buy{flex-basis:100%}}
`;
/* [3-couleurs] a Prestige outfit sold with all its colourways: the « 3 coloris inclus » mark (its colourways' dots), the detail's block and colourway picker */
const CSS3 = `
.fzs-incl{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;justify-self:start;max-width:100%;margin-top:4px;padding:2px 8px 2px 4px;overflow:hidden;font-size:12.5px;font-weight:800;line-height:1.35;letter-spacing:.07em;text-transform:uppercase;white-space:nowrap;text-overflow:ellipsis;color:#dcefff;background:linear-gradient(90deg,rgba(143,208,255,.22),rgba(214,230,245,.04));border:1px solid rgba(143,208,255,.55)}
.fzs-incl-dots{display:inline-flex;flex:none;padding-left:1px}
.fzs-incl-dots i{width:11px;height:11px;border-radius:50%;border:1px solid rgba(244,236,216,.75);background:linear-gradient(135deg,var(--a) 0 52%,var(--b) 52% 100%);box-shadow:0 1px 2px rgba(0,0,0,.6)}
.fzs-incl-dots i+i{margin-left:-3px}
.fzs-card .fzs-incl{font-size:11.5px;letter-spacing:.05em}
.fzs-bundle{display:grid;gap:8px;margin:0;padding:10px 12px 12px;border:1px solid rgba(143,208,255,.3);border-left:3px solid #8fd0ff;background:linear-gradient(90deg,rgba(143,208,255,.1),rgba(143,208,255,.015))}
.fzs-bundle .fzs-incl{margin-top:0;font-size:14px}
.fzs-bundle>p{margin:0;font-size:15.5px;line-height:1.3;color:var(--sand)}
.fzs-cwl{font-size:12.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
.fzs-cways{display:flex;flex-wrap:wrap;gap:8px}
.fzs-cw{flex:1 1 128px;display:grid;grid-template-columns:30px minmax(0,1fr);align-items:center;gap:2px 9px;min-width:0;min-height:50px;padding:6px 10px 6px 8px;text-align:left;background:var(--pan);border:1px solid var(--line);cursor:pointer;transition:border-color .12s,background .12s}
.fzs-cw:hover{border-color:var(--line2);background:var(--pan2)}
.fzs-cw[aria-pressed=true]{border-color:var(--amber);background:rgba(232,166,40,.13);box-shadow:inset 0 0 0 1px rgba(232,166,40,.4)}
.fzs-cw>i{width:30px;height:30px;border-radius:50%;border:2px solid rgba(244,236,216,.55);background:conic-gradient(from 200deg,var(--a) 0 120deg,var(--b) 120deg 240deg,var(--c) 240deg 360deg);box-shadow:0 1px 4px rgba(0,0,0,.6)}
.fzs-cw[aria-pressed=true]>i{border-color:var(--amber)}
.fzs-cw>span{display:grid;min-width:0}
.fzs-cw b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:15px;font-weight:700;line-height:1.12;overflow-wrap:anywhere;color:var(--white)}
.fzs-cw small{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--dim)}
.fzs-cw small.own{color:var(--green)}
.fzs-dwhat .fzs-incl{margin-top:6px}
.fzs-dlg{z-index:7}
@media (pointer:coarse){.fzs-cw{min-height:52px}}
@media (max-width:820px){.fzs-cw{flex:1 1 0;grid-template-columns:minmax(0,1fr);justify-items:center;gap:4px;padding:7px 4px 6px;text-align:center}.fzs-cw>span{justify-items:center}.fzs-cw>i{width:26px;height:26px}.fzs-cw b{font-size:13.5px}.fzs-card .fzs-incl{font-size:10.5px;letter-spacing:.03em;gap:4px;padding-right:5px}}
`;
let cssDone = false;
/* [menus-0112] Every rule is kept to the shop's own root, with no added weight (:where): settings.js uses the same .fzs-* names (tabs, body, head...)
   and the two sheets bent each other (the shop opened after the settings had its tabs in a column; the settings opened after the shop covered the top bar). */
const splitSel = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; else if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const scopeOne = (x, rootTail, under) => { const m = /^(html\S*)\s+(.+)$/.exec(x); if (m) return m[1] + ' ' + scopeOne(m[2], rootTail, under); return /^\.fzs(?![\w-])/.test(x) ? '.fzs' + rootTail + x.slice(4) : under + ' ' + x; };       // html.x .fzs-y: the page state first, then the shop
export const scopeCss = (css, rootTail, under) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[{}])(\s*)([^{}@]+)\{/g, (m, b, ws, sel) => b + ws + splitSel(sel).map(x => { x = x.trim(); if (!x || /^(from|to|[\d.]+%)$/.test(x)) return x; return scopeOne(x, rootTail, under); }).join(',') + '{');
const injectCss = () => { if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.id = 'fzs-shop-style'; s.textContent = scopeCss(CSS + CSS2 + CSS3, ':where([data-fid="shop:screen"])', ':where(.fzs[data-fid="shop:screen"])'); document.head.append(s); };
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  if (props) for (const k of Object.keys(props)) { const v = props[k]; if (v === null || v === undefined || v === false) continue; if (k === 'text') n.textContent = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const hex = h => '#' + (h >>> 0).toString(16).padStart(6, '0');

/* ---------- studio: soldier and equipment previews, same offscreen approach as the weapon preview ----------
   opts.stage: the outfit stage (round bevelled pedestal with a neon strip, spotlight, contact shadow, abstract backdrop).
   opts.fancy: haze cone, glow halos and backdrop lines (false = the simple static stage: lowest quality or reduced motion).
   opts.motion: cinematic shots and slow backdrop drift (false = one still shot). opts.ring: neon colour. */
const GLOW_VS = 'varying vec2 vUv;varying vec3 vP;varying vec3 vN;void main(){vUv=uv;vP=position;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// one program for every glow: 0 band rising from the neon, 1 disc falloff (light pool, floor halo), 2 haze cone, 3 contact shadow, 4 the neon's reflection on the top
const GLOW_FS = `uniform vec3 uColor;uniform float uK;uniform float uMode;uniform float uR0;uniform float uR1;varying vec2 vUv;varying vec3 vP;varying vec3 vN;
void main(){float a=0.;
 if(uMode<.5){float d=(vUv.y-.5)*2.;a=exp(-d*d*5.);}
 else if(uMode<1.5){float r=length(vP.xy);a=smoothstep(uR1,uR0,r);a*=a;}
 else if(uMode<2.5){float t=clamp(vP.y/uR1+.5,0.,1.);a=mix(.35,1.,t)*smoothstep(0.,.12,t)*smoothstep(1.,.86,t)*pow(abs(vN.z),1.8);}
 else if(uMode<3.5){float r=length(vP.xy)/uR0;a=1.-smoothstep(0.,1.,r);a*=a;gl_FragColor=vec4(0.,0.,0.,a*uK);return;}
 else{float d=(length(vP.xy)-uR0)/uR1;a=exp(-d*d*2.)*.85+exp(-d*d*.22)*.15;}
 gl_FragColor=vec4(uColor*uK*a,1.);}`;
const BLIT_FS = `uniform sampler2D t;uniform float uStage;uniform float uLines;uniform float uTime;uniform vec3 uTint;uniform float uAspect;varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
vec3 backdrop(vec2 uv){
 vec2 p=(uv-vec2(.5,.56))*vec2(uAspect,1.);float r=length(p);
 vec3 col=mix(vec3(.0052,.0075,.012),vec3(.0005,.0007,.0013),smoothstep(.02,.9,r));
 col+=uTint*.011*exp(-r*r*3.2);
 if(uLines>.5){
  float px=1./720.,l=0.;
  for(int i=0;i<4;i++){float fi=float(i);float o=fract(fi*.29+uTime*.006*(1.+fi*.35));vec2 a=vec2(-.2+o*1.4,1.1),b=vec2(-.6+o*1.4,-.1);l+=(1.-smoothstep(px*.6,px*2.2,seg(uv,a,b)))*(.5+.5*sin(fi*2.1));}
  float ring=abs(length(p*vec2(1.,1.15))-.42);l+=(1.-smoothstep(px*.5,px*2.,ring))*.8*smoothstep(.0,.25,abs(p.x));
  vec2 g=fract(vec2(p.x*7.,(p.y+.62)*7.));float grid=step(p.y,-.3)*(1.-smoothstep(0.,.035,min(g.x,g.y)))*smoothstep(-.3,-.62,p.y)*.35;
  col+=(uTint*.5+vec3(.25,.42,.6))*(l*.032+grid*.026);
 }
 return col;}
void main(){vec4 c=texture2D(t,vUv);vec3 bg;
 if(uStage>.5)bg=backdrop(vUv);else{vec2 p=vUv-.5;float r=dot(p,p);bg=mix(vec3(.105,.115,.095),vec3(.018,.02,.02),clamp(r*3.,0.,1.));}
 vec3 col=aces(c.rgb*1.05)+bg*(1.-clamp(c.a,0.,1.));gl_FragColor=vec4(pow(col,vec3(1./2.2)),1.);}`;
/** Neon colour of a rarity: its own colour, brightened (common's grey would look dead as a light). */
export const ringColorOf = rarity => ({ common: 0x9fe7e0, uncommon: 0x7be07a, rare: 0x5cb2ff, epic: 0xc187ff, legendary: 0xffb43a, prestige: 0xbfe4ff, front: 0xff3f5f })[rarity] || 0x9fe7e0;
export function createStudio(renderer, canvas, opts = {}) {
  const gl = renderer.getContext(); if (!gl || gl.isContextLost()) throw new Error('no WebGL context');
  const ctx2d = canvas.getContext('2d', { alpha: false }), W = canvas.width, H = canvas.height, scene = new THREE.Scene(), pivot = new THREE.Group(); scene.add(pivot);
  const stage = !!opts.stage, fancy = stage && opts.fancy !== false, motion = opts.motion !== false, ringCol = new THREE.Color(opts.ring ?? 0x9fe7e0);
  const hemi = new THREE.HemisphereLight(0xcfdcec, 0x5b4d3a, stage ? .55 : 1.3), key = new THREE.DirectionalLight(0xffe2bd, stage ? 1.0 : 2.8), rim = new THREE.DirectionalLight(stage ? ringCol : 0xb9cfff, stage ? 2.2 : 1.2);
  key.position.set(1.4, 2.6, 3); rim.position.set(-2.4, 1.2, -2.2); scene.add(hemi, key, rim);
  const back = stage ? new THREE.DirectionalLight(0xbcd4ff, 1.5) : null; if (back) { back.position.set(2.3, 1.7, -2.1); scene.add(back); }       // cool back light: a dark outfit keeps its outline against the dark backdrop
  const own = [];                         // stage geometries, materials and textures: released by dispose()
  let spot = null, neonMat = null, glows = [], under = null;
  if (stage) {
    const R = .62, mesh = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; own.push(geo, mat); scene.add(m); return m; };
    const glow = (mode, k, extra) => { const m = new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { uColor: { value: ringCol.clone() }, uK: { value: k }, uMode: { value: mode }, uR0: { value: extra.r0 || 0 }, uR1: { value: extra.r1 || 1 } }, transparent: true, depthWrite: false, side: extra.side || THREE.FrontSide,
      ...(mode === 3 ? { blending: THREE.NormalBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) }); glows.push(m); return m; };
    // pedestal: a lathe with bevelled top and bottom edges, satin dark metal (smooth enough to catch the neon and the spot)
    const prof = [[0, -.17], [R - .07, -.17], [R - .025, -.162], [R - .004, -.135], [R, -.11], [R, -.035], [R - .006, -.012], [R - .026, 0], [0, 0]].map(p => new THREE.Vector2(p[0], p[1]));
    mesh(new THREE.LatheGeometry(prof, 72), new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: .72, roughness: .26 }));
    const groove = mesh(new THREE.RingGeometry(R - .13, R - .118, 72), new THREE.MeshBasicMaterial({ color: 0x07080a }), .0015); groove.rotation.x = -Math.PI / 2;
    // the neon: one thin line all around the top, just inside the rim, and its soft reflection on the satin top
    neonMat = new THREE.MeshBasicMaterial({ color: ringCol.clone().multiplyScalar(2.8), toneMapped: false });
    const line = mesh(new THREE.TorusGeometry(R - .035, .0055, 6, 128), neonMat, .0045); line.rotation.x = Math.PI / 2;
    const refl = mesh(new THREE.RingGeometry(R - .2, R - .007, 96, 1), glow(4, .5, { r0: R - .035, r1: .05 }), .0025); refl.rotation.x = -Math.PI / 2; refl.renderOrder = 2;
    // the spotlight, tilted about 25 degrees from the front right: lit side, shaded side, pool and shadow offset
    const SP = new THREE.Vector3(.8, 3.05, .74), AIM = new THREE.Vector3(0, .85, 0), dir = AIM.clone().sub(SP).normalize(), hit = SP.clone().addScaledVector(dir, -SP.y / dir.y);
    const pc = new THREE.Vector2(hit.x, hit.z); if (pc.length() > .15) pc.setLength(.15);           // the pool stays on the pedestal
    const shadow = mesh(new THREE.CircleGeometry(.36, 40), glow(3, .62, { r0: .36 }), .003); shadow.rotation.x = -Math.PI / 2; shadow.position.x = -.09; shadow.position.z = -.08; shadow.scale.set(1.2, 1, 1); shadow.renderOrder = 1;       // cast away from the light
    const pool = mesh(new THREE.CircleGeometry(.44, 48), glow(1, .34, { r0: .08, r1: .44 }), .0035); pool.rotation.x = -Math.PI / 2; pool.position.x = pc.x; pool.position.z = pc.y; pool.renderOrder = 2; pool.material.uniforms.uColor.value.set(0xfff1dc);
    // the neon lights the boots and shins from below: one low point light at the front, and the hemisphere's ground colour
    under = new THREE.PointLight(ringCol.clone(), 1.15, 1.5, 2); under.position.set(0, .07, .5); scene.add(under);
    hemi.groundColor.copy(ringCol).multiplyScalar(.55);
    if (fancy) {
      mesh(new THREE.CylinderGeometry(R - .035, R - .035, .18, 96, 1, true), glow(0, .24, { side: THREE.DoubleSide }), .004).renderOrder = 3;       // light rising from the line (its lower half is inside the pedestal)
      const floor = mesh(new THREE.CircleGeometry(1.02, 64), glow(1, .14, { r0: R * .98, r1: 1.02 }), -.175); floor.rotation.x = -Math.PI / 2; floor.renderOrder = 0;
      const base = new THREE.Vector3(pc.x, 0, pc.y), L = SP.distanceTo(base);
      const cone = mesh(new THREE.CylinderGeometry(.08, .52, L, 48, 1, true), glow(2, .13, { r1: L, side: THREE.BackSide }));       // far wall only: the haze surrounds the outfit, never veils it
      cone.position.copy(SP).add(base).multiplyScalar(.5); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SP.clone().sub(base).normalize()); cone.renderOrder = 4; cone.material.uniforms.uColor.value.set(0xe8eeff);
    }
    spot = new THREE.SpotLight(0xfff4e6, 38, 8, .42, .55, 2); spot.position.copy(SP); spot.target.position.copy(AIM); scene.add(spot, spot.target);
  }
  const cam = new THREE.PerspectiveCamera(24, W / H, .05, 30);
  const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const hdr = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }), ldr = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const blitMat = new THREE.ShaderMaterial({ uniforms: { t: { value: hdr.texture }, uStage: { value: stage ? 1 : 0 }, uLines: { value: fancy ? 1 : 0 }, uTime: { value: 0 }, uTint: { value: ringCol.clone() }, uAspect: { value: W / H } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BLIT_FS });
  const blitScene = new THREE.Scene(), blitCam = new THREE.Camera(), blitGeo = new THREE.PlaneGeometry(2, 2), blit = new THREE.Mesh(blitGeo, blitMat); blit.frustumCulled = false; blitScene.add(blit);
  const RW = W, RH = H, pixels = new Uint8ClampedArray(W * H * 4), image = new ImageData(pixels, W, H);
  const _c = new THREE.Color();
  let pending = null;
  /* [vitrine] the camera follows cinematic shots (preview-shots.js) instead of the mouse: the subject stays still (front to the camera),
     the camera moves around it. opts.shots: 'soldier' | 'object'; opts.motion false = one still shot; opts.shiftX: the subject drawn that
     fraction of the width right of centre (the home tile keeps its text on the left); opts.onShot(info): each cut; opts.tag: the registry */
  const shots = createShots(opts.shots || (stage ? 'soldier' : 'object'), { still: opts.motion === false });
  const C = new THREE.Vector3(0, 1, 0), HALF = new THREE.Vector3(1, 1, 1), BASE_YAW = Math.PI;
  let alive = true, raf = 0, last = 0, dirty = true, tickFn = null, ready = false, halted = false, D = 3, fR = 1, clock = 0;
  if (opts.shiftX) cam.setViewOffset(W, H, -opts.shiftX * W, 0, W, H);
  shots.onShot(() => { dirty = true; }); if (opts.onShot) shots.onShot(opts.onShot);
  const rb = createReadback(renderer, RW, RH), frameMs = 1000 / (opts.fps || 30);       // the running shots copy their picture without stalling the page
  let pend = false, pendFade = 1;
  const collect = () => { if (!pend || !rb.poll(pixels)) return; pend = false; ctx2d.putImageData(image, 0, 0); dip(ctx2d, pendFade, RW, RH); };
  const draw = (async = false) => {
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear, ca = renderer.getClearAlpha(); renderer.getClearColor(_c);
    const p = shots.pose(), later = async && !!rb;
    try {
      pivot.rotation.set(0, BASE_YAW, 0);
      const r = aim(cam, p, C, HALF, D); cam.near = Math.max(.02, r - fR * 2.2); cam.far = r + fR * 2.2 + 4; cam.updateProjectionMatrix();       // the near plane follows the camera: never inside the model or the pedestal
      blitMat.uniforms.uTime.value = clock;
      renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(hdr); renderer.render(scene, cam); renderer.setRenderTarget(ldr); renderer.render(blitScene, blitCam);
      if (later) rb.start(); else renderer.readRenderTargetPixels(ldr, 0, 0, RW, RH, pixels);
    } finally { renderer.setRenderTarget(prev); renderer.autoClear = ac; renderer.setClearColor(_c, ca); }
    if (later) { pend = true; pendFade = p.fade; return; }
    pend = false; ctx2d.putImageData(image, 0, 0); dip(ctx2d, p.fade, RW, RH);
  };
  let autoOn = !shots.still, frames = 0, spent = 0, avg = 0;       // a slow machine keeps the preview but holds one still shot, like the weapon preview
  const tick = now => {
    if (!alive || halted) return; raf = requestAnimationFrame(tick); if (pend && !gl.isContextLost()) { const t1 = performance.now(); collect(); spent += performance.now() - t1; } if (!ready || document.hidden || now - last < frameMs - 1) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (autoOn && shots.step(dt)) dirty = true;
    if (autoOn && !shots.paused && tickFn) { tickFn(dt); dirty = true; } if (autoOn && !shots.paused && fancy) clock += dt;
    if (!dirty || pend || gl.isContextLost()) return; dirty = false;       // a copy still on its way: this frame waits for the GPU
    const t0 = performance.now(); draw(!shots.still); spent += performance.now() - t0; if (++frames === 24) { avg = spent / frames; if (avg > 22) { autoOn = false; shots.setStill(true); } frames = 0; spent = 0; }
  };
  const api = {
    pivot, scene, shots,
    /** Average draw time of the last 24 frames (ms) and whether the shots still move. */
    get stats() { return { avg: +avg.toFixed(2), autoOn, stage, fancy, W, H, shot: shots.info, halted }; },
    get aspect() { return cam.aspect; },       // [menus-0112] checked against the box's ratio
    frame(height, centerY, radius) { C.set(0, centerY, 0); HALF.set(radius, height / 2, radius); fR = radius; const vf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)); D = Math.max(height / (2 * vf), radius * 2 / (2 * vf * cam.aspect)) * 1.12; dirty = true; },
    /** Resolves once the shaders started by start() are linked (or gave up): dispose what the scene holds only then (rc8). */
    get settled() { return pending || Promise.resolve(); },
    onTick(fn) { tickFn = fn; },
    /** The neon colour (rarity of the item shown). */
    setRing(hex) { ringCol.set(hex); if (neonMat) neonMat.color.copy(ringCol).multiplyScalar(2.6); for (const m of glows) if (m.uniforms.uMode.value === 0 || m.uniforms.uMode.value === 4 || (m.uniforms.uMode.value === 1 && m.uniforms.uR1.value > 1)) m.uniforms.uColor.value.copy(ringCol); if (stage) { rim.color.copy(ringCol); hemi.groundColor.copy(ringCol).multiplyScalar(.55); if (under) under.color.copy(ringCol); } blitMat.uniforms.uTint.value.copy(ringCol); dirty = true; },
    async start() {
      const prev = renderer.getRenderTarget(); let wait;
      try { renderer.setRenderTarget(hdr); wait = renderer.compileAsync ? renderer.compileAsync(scene, cam) : null; renderer.setRenderTarget(ldr); renderer.compile(blitScene, blitCam); } finally { renderer.setRenderTarget(prev); }
      if (wait) { pending = Promise.race([wait, new Promise(r => setTimeout(r, 6000))]).catch(() => {}); await pending; pending = null; }
      if (!alive || gl.isContextLost()) return false;
      draw(); ready = true; last = performance.now(); if (!halted) raf = requestAnimationFrame(tick); if (opts.onShot) opts.onShot(shots.info); return true;
    },
    /** Stops drawing (the picture stays on the canvas) / draws again: the home tile holds the subject it does not show. */
    halt() { halted = true; cancelAnimationFrame(raf); },
    resume() { if (!halted) return; halted = false; if (alive && ready) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    /** Former drag, kept for the capture scripts: a still shot turned from the former framing. */
    rotate(dx, dy) { shots.turn(dx, dy); dirty = true; },
    /** Draws one frame now (captures reuse one studio). False if the context is lost. */
    render() { if (!alive || gl.isContextLost()) return false; draw(); return true; },
    get lost() { return gl.isContextLost(); },
    dispose() {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); studios.remove(api); if (rb) rb.dispose();
      const free = () => { for (const o of own) o.dispose(); blitGeo.dispose(); blitMat.dispose(); hdr.dispose(); ldr.dispose(); key.dispose(); rim.dispose(); hemi.dispose(); if (back) back.dispose(); if (spot) spot.dispose(); if (under) under.dispose(); };
      if (pending) pending.then(free); else free();       // rc8: three's compileAsync polls each material's program; freeing one before it is linked throws in its timer
    },
  };
  studios.add(api, opts.tag);
  return api;
}

/* ---------- [vitrine] controls of a studio preview (the shop, the wardrobe): pause / play, next angle, the shots' timeline.
   The rc8 zoom (wheel, pinch, + / −) and the drag are gone: the camera now moves by itself (player, 29/11). attachZoom keeps its name. ---------- */
export const zoomHint = T => { let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch { /* desktop */ } return T(coarse ? 'store.shotHintTouch' : 'store.shotHint'); };
export function attachZoom(view, canvas, get, T, o) { return attachShotControls(view, canvas, get, T, o); }

/* ---------- the screen ---------- */
const TABS = [['weekly', 'store.tab.weekly'], ['finishes', 'store.tab.finishes'], ['outfits', 'store.tab.outfits'], ['melee', 'store.tab.melee'], ['sets', 'store.tab.sets']];       // [armes-1p] melee: cosmetics of the base knife       // [no-p2w] no ARMES / ÉQUIPEMENTS: nothing that changes a fight is sold
const SLOT_ORDER = ['L', 'T', 'M'];
const gearPic = id => new URL('map-shots/gear-' + id + '.webp', import.meta.url).href;
const shotUrl = id => new URL(`weapon-shots/${encodeURIComponent(id)}.webp`, import.meta.url).href;
const finShot = id => shotUrl('fin-' + id);
/* outfit pictures (.handoff/shop/capture-outfits.cjs): only the ids listed in outfit-shots/index.json are requested, so a colourway added later shows its swatch, never a 404 */
const outfitShot = id => new URL(`outfit-shots/${encodeURIComponent(id)}.webp`, import.meta.url).href;
let shotsP = null;
const loadOutfitShots = () => shotsP || (shotsP = fetch(new URL('outfit-shots/index.json', import.meta.url)).then(r => (r.ok ? r.json() : null)).then(j => new Set(j && Array.isArray(j.ids) ? j.ids : [])).catch(() => new Set()));       // the real weapon in this finish (.handoff/shop/capture-finishes.cjs)

/** The weekly pool: everything sold for credits (the shop and the home tile draw the same selection from it). */
const weeklyPool = outfits => [...FINISHES.filter(f => !notSold(f)).map(f => ({ key: 'finish:' + f.id, kind: 'finish', rarity: f.rarity, family: f.family || f.pattern })),
  ...outfits.filter(o => !notSold(o) && amountOf(outfitPrice(o)) > 0).map(o => ({ key: 'outfit:' + o.id, kind: 'outfit', rarity: outfitRarity(o), family: o.setId || 'base' }))];
let fitsMod = null;
const loadFits = async () => { if (fitsMod) return fitsMod; try { const m = await import('./outfits.js?v=rc10.23'); if (!outfitHook.attach && m.attachOutfit) outfitHook.attach = m.attachOutfit; if (!globalThis.FZOutfitSets) globalThis.FZOutfitSets = m.OUTFIT_SETS; fitsMod = m; } catch { fitsMod = {}; } return fitsMod; };
/** [vitrine] This week's selection as the shop shows it, for the home tile « Sortie de la semaine ».
    { week: { featured, keys, start, end }, items: [{ key, kind: 'finish' | 'outfit', id, def, rarity }] } in the shop's order (featured first). */
export async function weeklyShowcase() {
  const m = await loadFits(), outfits = [...OUTFITS, ...(m.OUTFIT_SETS || [])], week = weeklyRotation(weeklyPool(outfits));
  const items = week.keys.map(key => { const i = key.indexOf(':'), kind = key.slice(0, i), id = key.slice(i + 1), def = kind === 'finish' ? finishById(id) : outfits.find(o => o.id === id);
    return def ? { key, kind, id, def, rarity: kind === 'finish' ? def.rarity : outfitRarity(def) } : null; }).filter(Boolean);
  return { week, items, pictures: await loadOutfitShots() };
}
/** [vitrine] One live preview for the home tile: { type: 'weapon', def, fin } or { type: 'soldier', outfit, weaponId, fin }, in the shots' studio.
    opts: createStudio / createWeaponPreview options (motion, shiftX, onShot, tag) + fancy. Resolves { obj, dispose } once drawn, or null. */
export async function buildPreview(renderer, canvas, spec, opts = {}) {
  if (spec.fin) await prepareFinishes([spec.fin]);
  if (spec.type === 'weapon') {
    const obj = createWeaponPreview(renderer, canvas, spec.def, opts); obj.setFinish(spec.fin || null);
    if (!(await obj.start(spec.def))) { obj.dispose(); return null; }
    return { obj, dispose: () => obj.dispose() };
  }
  const m = await loadFits(), o = [...OUTFITS, ...(m.OUTFIT_SETS || [])].find(x => x.id === spec.outfit) || null;
  if (o && o.colorway && m.prepareOutfits) { try { await m.prepareOutfits(() => new Promise(r => setTimeout(r, 0)), [o.id]); } catch (e) { console.warn('[shop] outfit', e); } }
  const obj = createStudio(renderer, canvas, { stage: true, fancy: opts.fancy !== false, ring: ringColorOf(outfitRarity(o)), ...opts });
  const pal = !o ? undefined : Array.isArray(o.c) ? o.c : [o.palette?.cloth ?? 0x4c5238, o.palette?.cloth2 ?? 0x2a2e22, o.palette?.plate ?? 0x7c7a5c];
  const sol = createSoldier(obj.pivot, { palette: pal, weaponId: spec.weaponId, outfit: o && o.colorway ? o.id : undefined, outfitLod: 0 });
  soldierFinish(sol, spec.fin || null);
  const pose = { vx: 0, vz: 0, yaw: 0, aimPitch: -.08, grounded: true, crouch: 0, y: 0 }; sol.update(1 / 60, pose);
  obj.frame(2.55, .8, 1.1); obj.onTick(dt => sol.update(dt, pose));
  const dispose = () => { obj.dispose(); (obj.settled || Promise.resolve()).then(() => { try { sol.dispose(); } catch { /* gone */ } }); };
  if (!(await obj.start())) { dispose(); return null; }
  return { obj, dispose };
}

let live = null;       // one shop at a time: a second openShop() call focuses the open one
/** deps: { engine, profile, i18n } required; optional { sfx(name), weaponType(w), outfitName(o), onChange(), onClose(), focus: { tab: 'finishes' | 'outfits' | ..., id } }.
    The season pass opens the 3D preview on one of its items with openShop({ engine, profile, i18n, focus: { tab: 'finishes', id: 's1_signal' } }). */
export async function openShop(deps) {
  if (live) { live.focus(deps && deps.focus); return live; }
  injectCss();
  const { engine, profile, i18n, onChange, onClose } = deps, sfx = deps.sfx || (() => {}), weaponType = deps.weaponType || (w => w.type || ''), outfitName = deps.outfitName || (o => (o ? o.name : ''));
  const T = (k, p) => i18n.t(k, p), lang = () => i18n.lang || 'fr', num = n => Number(n).toLocaleString(lang()).replace(/\u202f|\u00a0/g, ' ');
  // premium outfit sets (outfits.js: ÉCLIPSE, COLOSSE...) and their colourways, when that module is there
  let specials = [], fitSets = [{ id: 'eclipse', name: 'ÉCLIPSE' }];
  try { const m = await import('./outfits.js?v=rc10.23'); specials = m.OUTFIT_SETS || []; if (m.setOf) fitSets = m.setOf(); globalThis.FZOutfitSets = specials; if (!outfitHook.attach && m.attachOutfit) outfitHook.attach = m.attachOutfit; if (m.prepareOutfits) { deps.prepOutfits = m.prepareOutfits; } } catch { /* the shop works without it */ }
  const outfitShots = await loadOutfitShots();
  let gvMod = null, gv = null;       // [shop-groups] TENUES and REVÊTEMENTS: one card per model, its page with every variant (shop-groups-ui.js); without it, the flat list
  try { gvMod = await import('./shop-groups-ui.js?v=rc10.23'); } catch (e) { console.warn('[shop] models unavailable, flat list', e); }
  const gvSafe = (fn, fb) => { try { return fn(); } catch (e) { console.warn('[shop] models', e); return fb; } };
  const allOutfits = () => [...OUTFITS, ...specials], sets = buildSets(OUTFITS, specials);
  const outfitById = id => allOutfits().find(o => o.id === id) || null;
  const outLabel = o => (o.colorway ? (T('outfit.' + o.id) !== 'outfit.' + o.id ? T('outfit.' + o.id) : `${o.name} ${o.colorway}`) : outfitName(o));       // a colourway with its own i18n label uses it
  /* [3-couleurs] a Prestige outfit is sold with all its colourways (profile.quote(...).bundle: their ids): « 3 coloris inclus » on its cards, in its
     detail (with a colourway picker that previews each one) and in the confirmation; one purchase gives them all. */
  const cwColors = o => { const p = (o && o.palette) || {}; return [p.cloth ?? 0x4c5238, p.plate ?? p.cloth2 ?? 0x2a2e22, p.accent ?? p.plate2 ?? p.plate ?? 0x7c7a5c, p.glow ?? p.accent ?? 0x7c7a5c]; };
  const bundleText = n => { const s = T('store.bundle', { n }); return s === 'store.bundle' ? `${n} ×` : s; };
  const bundleTag = (ids, fid) => el('span', { class: 'fzs-incl', 'data-fid': fid || 'shop:bundle-tag', title: bundleText(ids.length) },
    el('span', { class: 'fzs-incl-dots', 'aria-hidden': 'true' }, ids.slice(0, 4).map(id => { const c = cwColors(outfitById(id)); return el('i', { style: `--a:${hex(c[1])};--b:${hex(c[2])}` }); })), bundleText(ids.length));
  const gearIds = GX ? SLOT_ORDER.flatMap(s => GX.listFor(s)) : [];
  // weekly rotation: everything sold for credits, the same for everyone; "new" = not in last week's selection
  const pool = weeklyPool(allOutfits());
  let week = null, fresh = new Set();
  const refreshWeek = () => { week = weeklyRotation(pool); const prev = weeklyRotation(pool, new Date(week.start.getTime() - 864e5)); fresh = new Set(week.keys.filter(k => !prev.keys.includes(k))); };
  refreshWeek();
  const st = { tab: 'weekly', filter: 'all', status: 'all', sel: { weapons: profile.data.primary, gear: gearIds[0] || null, finishes: 'ecl_jaune', outfits: profile.data.outfit, melee: (profile.meleeOf && profile.meleeOf()) || MELEE_IDS[0], sets: sets[0]?.id || null, weekly: week.featured }, target: profile.data.primary };
  const root = el('div', { class: 'fzs' + (document.querySelector('[data-fid="pass:screen"]') ? ' is-sub' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': T('store.title'), 'data-fid': 'shop:screen' });       // [menus-0112] is-sub: opened from the pass, RETOUR (back to the pass) stays
  const glCanvas = engine && engine.internals && engine.internals.renderer ? engine.internals.renderer.domElement : null;
  let closed = false, cur = null, curKey = '', load = 0, dlg = null, toastT = 0, offLoad = null, previewTimer = 0;

  /* ---------- preview ---------- */
  const canvas = el('canvas', { role: 'img', tabindex: '0', 'aria-label': T('store.preview'), 'data-fid': 'shop:preview' }), fallback = el('img', { alt: '' }), view = el('div', { class: 'fzs-view' }, fallback, canvas, el('span', { class: 'fzs-hint', text: zoomHint(T) }));
  const ctl = attachShotControls(view, canvas, () => (cur && cur.obj && cur.obj.shots ? cur.obj : null), T, { fid: 'shop:shot' });       // [vitrine] cinematic shots on every preview: pause / play, next angle (no drag, no zoom)
  const dropPreview = () => { const p = cur; cur = null; curKey = ''; if (p) { try { p.obj.dispose(); } catch (e) { console.warn('[shop] preview', e); } if (p.extra) { const ex = p.extra; (p.obj.settled || Promise.resolve()).then(() => { try { ex(); } catch { /* ignore */ } }); } } canvas.classList.remove('is-on'); };       // rc8: the soldier is freed once its shaders are linked
  const onLost = () => { load++; clearTimeout(previewTimer); dropPreview(); }, onBack = () => { if (!closed) syncPreview(); };       // lost: the card's picture stays; restored: the 3D comes back
  if (glCanvas) { glCanvas.addEventListener('webglcontextlost', onLost); glCanvas.addEventListener('webglcontextrestored', onBack); }
  const offShape = watchShape(view, () => (cur ? [canvas] : []), () => { if (closed || !cur) return; load++; dropPreview(); syncPreview(true); });       // [menus-0112] the view changed shape (window, column): the 3D is made again at the new ratio
  const sizeCanvas = () => fitCanvas(canvas, view, { maxPx: 330000 });       // [menus-0112] the view's own ratio (its height is capped in vh, its width follows the column): never stretched

  /** What the selected item shows: a weapon (with a finish), a soldier (with an outfit) or a piece of equipment. */
  function wanted() {
    const it = selected(); if (!it) return null;
    if (it.kind === 'weapon') return { type: 'weapon', id: it.id, fin: profile.finOf(it.id) };
    if (it.kind === 'finish') return { type: 'weapon', id: st.target, fin: it.id };
    if (it.kind === 'gear') return { type: 'gear', id: it.id };
    if (it.kind === 'melee') return { type: 'weapon', id: MELEE_BASE, melee: it.id };       // [armes-1p]
    if (it.kind === 'outfit') return { type: 'soldier', outfit: it.id, weaponId: profile.data.primary, fin: profile.finOf(profile.data.primary) };
    const s = it.set; return { type: 'soldier', outfit: s.outfit, weaponId: profile.data.primary, fin: s.finishes[0] };
  }
  // the simple static stage: lowest graphics preset, or reduced motion (game setting or system)
  const lowFx = () => { try { return !!(deps.settings && /^(bas|mobile)$/.test(deps.settings.get('graphics.preset'))); } catch { return false; } };
  const stillFx = () => stillWanted(deps.settings);
  const shotOpts = (motion, extra) => ({ motion, onShot: ctl.sync, tag: 'shop', ...extra });       // [vitrine] the shots: paused by the player = the new item waits on its full view
  const held = p => { if (ctl.paused && p.obj.shots) p.obj.shots.rest(); };
  const paletteOf = o => { if (!o) return undefined; if (Array.isArray(o.c)) return o.c; const p = o.palette || {}; return [p.cloth ?? 0x4c5238, p.cloth2 ?? 0x2a2e22, p.plate ?? 0x7c7a5c]; };
  function syncPreview(now) { clearTimeout(previewTimer); previewTimer = setTimeout(applyPreview, now ? 0 : 110); }
  async function applyPreview() {
    if (closed || !glCanvas || engine.running || engine.loading) return;
    const w = wanted(); if (!w) return;
    const key = w.type === 'weapon' ? `w:${w.id}${w.melee ? ':' + w.melee : ''}` : w.type === 'gear' ? `g:${w.id}` : `s:${w.outfit}:${w.weaponId}:${w.fin || ''}`;
    fallback.src = w.type === 'weapon' ? shotUrl(w.melee || w.id) : w.type === 'gear' ? gearPic(w.id) : shotUrl(w.weaponId);
    if (key === curKey && cur) { if (w.type === 'weapon') { if (w.fin) await prepareFinishes([w.fin]); if (!closed && cur && curKey === key) cur.obj.setFinish(w.fin); } return; }
    const tok = ++load; dropPreview(); curKey = key;
    try {
      sizeCanvas(); const R = engine.internals.renderer;
      if (w.fin) await prepareFinishes([w.fin]); if (tok !== load || closed) return;
      let p;
      if (w.type === 'weapon') {
        const def = WEAPONS.find(x => x.id === w.id); if (!def) return;
        p = { obj: createWeaponPreview(R, canvas, profile.armed ? profile.armed(def) : def, shotOpts(!stillFx(), w.melee ? { melee: w.melee } : undefined)) }; cur = p; held(p);
        p.obj.setFinish('ecl_rouge');         // both kinds of finished material exist while the shaders link: changing finish later compiles nothing
        finishTexture('ecl_rouge');
        if (!(await p.obj.start(profile.armed ? profile.armed(def) : def)) || tok !== load) { if (cur === p) dropPreview(); return; }
        p.obj.setFinish(w.fin);
      } else if (w.type === 'gear') {
        const m = gearModel(THREE, w.id), s = createStudio(R, canvas, shotOpts(!stillFx())); p = { obj: s }; cur = p; held(p);
        const mesh = new THREE.Mesh(m.geo, gearMaterial(THREE, true)); m.geo.computeBoundingBox(); const c = m.geo.boundingBox.getCenter(new THREE.Vector3()); mesh.position.copy(c).negate(); s.pivot.add(mesh); s.frame(m.radius * 2.1, 0, m.radius * 1.1);
        if (!(await s.start()) || tok !== load) { if (cur === p) dropPreview(); return; }
      } else {
        const o = outfitById(w.outfit), s = createStudio(R, canvas, shotOpts(!lowFx() && !stillFx(), { stage: true, fancy: !lowFx(), ring: ringColorOf(outfitRarity(o)) })); p = { obj: s }; cur = p; held(p);
        if (o && o.colorway && deps.prepOutfits) { try { await deps.prepOutfits(() => new Promise(r => setTimeout(r, 0)), [o.id]); } catch (e) { console.warn('[shop] outfit', e); } if (tok !== load) { if (cur === p) dropPreview(); return; } }
        const sol = createSoldier(s.pivot, { palette: paletteOf(o), weaponId: w.weaponId, outfit: o && o.colorway ? o.id : undefined, outfitLod: 0 });       // rc8: the finest outfit level (the close-up shots get near the helmet)
        soldierFinish(sol, w.fin); p.extra = () => sol.dispose();
        const pose = { vx: 0, vz: 0, yaw: 0, aimPitch: -.08, grounded: true, crouch: 0, y: 0 }; sol.update(1 / 60, pose);
        s.frame(2.55, .8, 1.1); s.onTick(dt => sol.update(dt, pose));
        if (!(await s.start()) || tok !== load) { if (cur === p) dropPreview(); return; }
      }
      if (tok === load && cur === p) canvas.classList.add('is-on');
    } catch (e) { console.warn('[shop] 3D preview unavailable, keeping the picture', e); if (tok === load) dropPreview(); }
  }

  /* ---------- catalogue ---------- */
  const weaponList = () => WEAPONS.filter(w => w.slot < 2);
  const itemOf = (tab, id) => {
    if (id === null || id === undefined) return null;
    if (tab === 'weekly') { const i = String(id).indexOf(':'), k = String(id).slice(0, i), x = itemOf(k === 'finish' ? 'finishes' : k === 'outfit' ? 'outfits' : 'sets', String(id).slice(i + 1)); return x && { ...x, key: id }; }
    if (tab === 'weapons') { const w = weaponList().find(x => x.id === id); return w ? { kind: 'weapon', id, w, name: w.name, sub: weaponType ? weaponType(w) : w.type, rarity: null, q: profile.quote('weapon', id) } : null; }
    if (tab === 'gear') { const g = GX && GX.ITEMS[id]; return g ? { kind: 'gear', id, g, name: GX.nameOf(id, lang()), sub: GX.slotName(g.slot, lang()), rarity: null, q: profile.quote('gear', id) } : null; }
    if (tab === 'finishes') { const f = finishById(id); return f ? { kind: 'finish', id, f, name: finishName(f, lang()), sub: pickLang(rarityOf(f.rarity).n, lang()), rarity: f.rarity, q: profile.quote('finish', id) } : null; }
    if (tab === 'outfits') { const o = outfitById(id); return o ? { kind: 'outfit', id, o, name: outLabel(o), sub: pickLang(rarityOf(outfitRarity(o)).n, lang()) + (o.mapName ? ' · ' + o.mapName : ''), rarity: outfitRarity(o), q: profile.quote('outfit', id) } : null; }
    if (tab === 'melee') { const m = meleeById(id); return m ? { kind: 'melee', id, m, name: meleeName(id, lang()), sub: pickLang(rarityOf(m.rarity).n, lang()), rarity: m.rarity, q: profile.quote('melee', id) } : null; }       // [armes-1p]
    const s = sets.find(x => x.id === id); if (!s) return null;
    const o = outfitById(s.outfit); return { kind: 'set', id, set: s, o, name: pickLang(s.n, lang()), sub: T('store.setParts', { n: 1 + s.finishes.length }), rarity: outfitRarity(o), q: profile.quote('set', id, s) };
  };
  const selected = () => itemOf(st.tab, st.sel[st.tab]);
  const tabIds = () => (st.tab === 'weekly' ? week.keys : st.tab === 'weapons' ? weaponList().map(w => w.id) : st.tab === 'gear' ? gearIds : st.tab === 'finishes' ? FINISHES.map(f => f.id) : st.tab === 'outfits' ? allOutfits().map(o => o.id) : st.tab === 'melee' ? MELEE_IDS.slice() : sets.map(s => s.id));
  const filters = () => {
    if (st.tab === 'weekly' || st.tab === 'melee') return [];
    if (st.tab === 'weapons') { const cats = WEAPON_CATS.filter(c => weaponList().some(w => w.cat === c.id)); return cats.map(c => [c.id, T('weaponCat.' + c.id) === 'weaponCat.' + c.id ? c.name : T('weaponCat.' + c.id), it => it.w.cat === c.id]); }
    if (st.tab === 'gear') return SLOT_ORDER.map(s => [s, GX.slotName(s, lang()), it => it.g.slot === s]);
    if (st.tab === 'finishes') return FINISH_GROUPS.map(g => [g.id, pickLang(g.n, lang()), it => g.test(it.f)]);
    if (st.tab === 'outfits' && gv) return [['base', T('store.fBase'), it => !it.o.colorway], ['coll', gv.label('fColl'), it => !!it.o.colorway && typeof it.o.map !== 'string' && !it.q.exclusive], ['maps', T('store.fMaps'), it => !!it.o.colorway && typeof it.o.map === 'string']];       // [shop-groups] one card per set already: the per-set chips became the search
    if (st.tab === 'outfits') return [['base', T('store.fBase'), it => !it.o.colorway], ...fitSets.filter(f => !f.map).map(f => [f.id, f.name, it => !!it.o.colorway && (it.o.setId || 'eclipse') === f.id]),       // one filter per set (COLOSSE is the outfit, never the Colosse H-50 pistol)
      ...(fitSets.some(f => f.map) ? [['maps', T('store.fMaps'), it => !!it.o.colorway && typeof it.o.map === 'string']] : [])];       // the map-themed sets (outfit-map-*.js) share one filter; each shows its map under its name
    return [['eclipse', 'ÉCLIPSE', it => it.set.family === 'eclipse'], ['base', T('store.fBase'), it => it.set.family !== 'eclipse']];
  };
  const isOn = it => it.kind === 'melee' ? !!profile.meleeOf && profile.meleeOf() === it.id : it.kind === 'weapon' ? [profile.data.primary, profile.data.secondary].includes(it.id) : it.kind === 'gear' ? profile.data.gx[it.g.slot] === it.id : it.kind === 'finish' ? profile.data.cos.w[st.target] === it.id : it.kind === 'outfit' ? profile.outfitWorn(it.id) : profile.outfitWorn(it.set.outfit) && it.set.finishes.includes(profile.data.cos.w[profile.data.primary]);
  // rc8: « Possédé » (label and filter) = really owned; the TEST_UNLOCK_ALL unlocks are not « owned » (q.mine from shop-ledger.js)
  const mine = q => (q.mine === undefined ? q.owned && !q.test : !!q.mine);
  const buyable = q => !mine(q) && !q.notSold && q.known !== false && q.levelOk && q.missing === 0;
  const inCat = () => { const all = tabIds().map(id => itemOf(st.tab, id)).filter(Boolean), f = filters().find(x => x[0] === st.filter); return f ? all.filter(it => f[2](it)) : all; };
  const visible = () => inCat().filter(it => !frontHidden(it)).filter(it => st.status === 'owned' ? mine(it.q) : st.status === 'buy' ? buyable(it.q) : true).filter(it => !gv || gvSafe(() => gv.match(it), true));       // [shop-groups] the search
  /** Why the list is empty, and the way out (Tout afficher). */
  function emptyWhy() {
    const items = inCat();
    if (st.status === 'owned') return T('store.emptyOwned');
    if (st.status !== 'buy' || !items.length) return T('store.noResult');
    const left = items.filter(it => !mine(it.q) && !it.q.notSold && it.q.known !== false);
    if (!left.length) return items.every(it => mine(it.q)) ? T('store.emptyAllOwned') : T('store.emptyPassOnly');
    const cheapOk = left.filter(it => it.q.missing === 0);
    if (cheapOk.length) return T('store.emptyBuyLvl', { n: Math.min(...cheapOk.map(it => it.q.level || 1)) });
    const near = left.reduce((a, b) => (b.q.missing < a.q.missing ? b : a));       // [eclats] the closest item decides the currency of the message
    if (near.q.cur === 'eclats') return EC.tx('missing', lang(), { n: num(near.q.missing) });
    return T('store.emptyBuy', { cr: num(profile.data.cr), n: num(Math.min(...left.filter(it => it.q.cur !== 'eclats').map(it => it.q.missing))) });
  }

  /* ---------- drawing ---------- */
  const tabsEl = el('div', { class: 'fzs-tabs', role: 'tablist', 'aria-label': T('store.title') }), balEl = el('div', { class: 'fzs-bal' }), listEl = el('div', { class: 'fzs-list', role: 'tabpanel' }), detailEl = el('div', { class: 'fzs-detail' });
  const swatchJobs = [];
  let swatchRun = false;
  const pumpSwatches = () => { if (swatchRun) return; swatchRun = true; const step = () => { if (closed || !swatchJobs.length) { swatchRun = false; return; } const j = swatchJobs.shift(); if (j.c.isConnected) { try { drawSwatch(j.c, j.id); } catch { /* the card keeps its colour */ } } setTimeout(step, 0); }; setTimeout(step, 0); };
  /* [boutique-doublons] the living front registers its camp camos for seasons 1 to 6 (front-ui.js), all alike: the shop showed 12 « Passe · palier — » look-alikes.
     Now: the current season's two only (plus any the player owns), in their own section, read « Front vivant · saison N ». */
  const frontItem = q => !!q && q.kind === 'finish' && !q.exclusive && (finishById(q.id) || {}).source === 'front';
  const frontSeason = q => { const s = String((finishById(q.id) || {}).season || ''); return /^s\d+$/.test(s) ? +s.slice(1) : 1; };
  const frontNow = () => { try { const s = globalThis.FZFront && globalThis.FZFront.state && globalThis.FZFront.state.season; return s && Number.isInteger(s.n) && s.n > 0 ? s.n : 1; } catch { return 1; } };
  const frontHidden = it => frontItem(it.q) && !mine(it.q) && frontSeason(it.q) !== frontNow();
  const plusItem = q => !!q && q.kind === 'finish' && (finishById(q.id) || {}).source === 'plus';       // [front-plus] a FRONT+ monthly camo (plus-camo.js): « FRONT+ », never « Passe · palier — »
  const PLUS_ONLY = ['Offert aux abonnés FRONT+ : le camouflage de chaque mois payé, gardé pour toujours.', 'Given to FRONT+ subscribers: the camo of each month paid, kept forever.', 'Para los suscriptores FRONT+: el camuflaje de cada mes pagado, para siempre.', 'Für FRONT+-Abonnenten: die Tarnung jedes bezahlten Monats, für immer.', 'Oferecido aos subscritores FRONT+: a camuflagem de cada mês pago, para sempre.', 'Per gli abbonati FRONT+: la mimetica di ogni mese pagato, per sempre.'];
  const priceText = q => (q.exclusive ? pickLang(EXCLUSIVE_TEXT.mark, lang()) : q.notSold && plusItem(q) ? 'FRONT+' : q.notSold && frontItem(q) ? T('store.frontItem', { n: frontSeason(q) }) : q.notSold ? T('store.passItem', { n: q.passTier ?? '—' }) : q.cost === 0 ? T('store.free') : EC.amountText(q.cur, q.cost, lang()));
  const priceNode = q => (q.notSold || q.cost === 0 ? priceText(q) : EC.amountEl(q.cur, q.cost, lang()));       // [eclats] Éclats: number + shard icon, credits: number + ₡
  const premium = q => q.cur === 'eclats' && !q.notSold;
  const limitedText = () => { const ms = Math.max(0, week.end - Date.now()), h = Math.floor(ms / 36e5); return h >= 24 ? EC.tx('limited', lang(), { d: Math.floor(h / 24) }) : EC.tx('limitedH', lang(), { h: Math.max(1, h) }); };       // « Part dans 3 j »
  const getEclats = () => { sfx('ui'); EC.openPacks({ profile, i18n, engine, settings: deps.settings, sfx, onClose: () => { if (!closed) { draw(); } } }); };
  /** The finish's picture; if the file is missing, its generated pattern takes the same place. */
  function finishPic(box, fid, place) {
    const swatch = () => { const c = el('canvas', { width: 128, height: 128, 'aria-hidden': 'true', style: `background:${hex(finishById(fid).c[1])};${place}` }); box.append(c); swatchJobs.push({ c, id: fid }); pumpSwatches(); };
    const f = finishById(fid); if (!f || (f.source && !f.picture)) { swatch(); return; }       // a pass finish ships no picture unless it says so: no request, no 404
    box.append(el('img', { class: 'fzs-fin', alt: '', loading: 'lazy', decoding: 'async', style: place || null, src: finShot(fid), onerror: e => { e.target.remove(); swatch(); } }));
  }
  function picture(it) {
    const box = el('span', { class: 'fzs-pic' });
    if (it.kind === 'weapon') box.append(el('img', { alt: '', loading: 'lazy', src: shotUrl(it.id), onerror: e => e.target.remove() }));
    else if (it.kind === 'gear') box.append(el('img', { alt: '', loading: 'lazy', src: gearPic(it.id), onerror: e => e.target.remove() }));
    else if (it.kind === 'melee') { box.append(el('span', { class: 'fzs-sw' }, [it.m.pal.blade, it.m.pal.handle, it.m.pal.accent].map(c => el('i', { style: `background:${hex(c)}` })))); box.append(el('img', { class: 'fzs-fin', alt: '', loading: 'lazy', decoding: 'async', src: shotUrl(it.id), onerror: e => e.target.remove() })); }       // [armes-1p] its studio picture over its colours
    else if (it.kind === 'finish') { finishPic(box, it.id, ''); if (it.f.family === 'eclipse') box.append(el('i', { class: 'fzs-acc', style: `background:${hex(it.f.accent)}` })); }       // the eight ÉCLIPSE differ by their accent colour
    else {
      const o = it.o, cols = o && Array.isArray(o.c) ? o.c : o && o.palette ? [o.palette.cloth, o.palette.plate, o.palette.accent] : [0x444444, 0x333333, 0x222222], sw = el('span', { class: 'fzs-sw' }, cols.map(c => el('i', { style: `background:${hex(c)}` })));
      box.append(sw);
      const oid = it.kind === 'set' ? it.set.outfit : it.id, has = outfitShots.has(oid);
      if (has) box.append(el('img', { class: 'fzs-fin', alt: '', loading: 'lazy', decoding: 'async', style: it.kind === 'set' ? 'left:0;width:50%' : null, src: outfitShot(oid), onerror: e => e.target.remove() }));
      if (it.kind === 'set' && it.set.finishes.length) finishPic(box, it.set.finishes[0], has ? 'left:50%;width:50%' : 'left:24%;width:76%');
    }
    return box;
  }
  function card(it) {
    const q = it.q, on = isOn(it), key = st.tab === 'weekly' ? it.key : it.id, r = it.rarity ? rarityOf(it.rarity).color : null, feat = st.tab === 'weekly' && key === week.featured;
    const selectedNow = st.sel[st.tab] === key || (st.tab === 'weekly' && it.kind === 'outfit' && !!q.bundle && q.bundle.some(x => st.sel.weekly === 'outfit:' + x));       // [3-couleurs] the week's Prestige card stays picked while another of its colourways is previewed
    const stateEl = on ? el('span', { class: 'fzs-state on', text: T('store.equipped') }) : mine(q) ? el('span', { class: 'fzs-state own', text: T('store.owned') }) : !q.levelOk ? el('span', { class: 'fzs-state lock', text: T('store.lvlShort', { n: q.level }) }) : q.level > 1 ? el('span', { class: 'fzs-state', text: T('store.lvlShort', { n: q.level }) }) : null;
    const pic = picture(it); if (st.tab === 'weekly' && fresh.has(key)) pic.append(el('span', { class: 'fzs-new', text: T('store.new') }));
    if (st.tab === 'weekly' && premium(q) && !mine(q)) pic.append(el('span', { class: 'fzs-lim', 'data-fid': 'shop:limited', text: limitedText() }));       // [eclats] limited time: the countdown of the week
    if (q.exclusive && !mine(q)) pic.append(el('span', { class: 'fzs-exclmark', 'data-fid': 'shop:exclusive' }, lockEl(), pickLang(EXCLUSIVE_TEXT.mark, lang())));       // [champion-s1] locked until owned
    else if (q.notSold && !q.exclusive) pic.append(el('span', { class: 'fzs-passmark', text: plusItem(q) ? 'FRONT+' : frontItem(q) ? 'FRONT' : T('store.passMark') }));       // [menus-0112] a pass item reads apart at a glance
    else if (mine(q)) pic.append(el('span', { class: 'fzs-ownmark', 'aria-hidden': 'true', text: '✓' }));
    const sub = st.tab === 'weekly' ? `${kindName(it)} · ${it.sub}` : it.sub;       // [menus-0112] the week mixes kinds: say what each one is
    return el('button', { type: 'button', class: `fzs-card${feat ? ' feat' : ''}${q.exclusive ? ' is-excl' + (mine(q) ? '' : ' is-locked') : q.notSold ? ' is-pass' : premium(q) ? ' is-ec' : ''}`, style: r ? `--r:${r}` : null, 'aria-pressed': selectedNow ? 'true' : 'false', 'data-fid': `shop:item:${it.kind}:${it.id}`, onclick: () => pick(key) },
      feat ? el('span', { class: 'fzs-flag', text: T('store.featured') }) : null, q.test && q.cost > 0 && !q.notSold && !mine(q) ? el('span', { class: 'fzs-mark', text: T('store.testMark') }) : null, pic,
      el('span', { class: 'fzs-info' }, el('span', { class: 'fzs-name', text: it.name }), el('span', { class: 'fzs-sub', text: sub }),
        it.kind === 'outfit' && q.bundle ? bundleTag(q.bundle) : null,       // [3-couleurs]
        el('span', { class: 'fzs-row' }, el('span', { class: `fzs-price${q.exclusive ? ' fzs-excl' : q.notSold ? ' fzs-pass' : !mine(q) && q.missing > 0 ? ' is-short' : ''}` }, q.notSold ? priceText(q) : mine(q) ? '' : priceNode(q)), stateEl)));
  }
  /* [menus-0112] what an item is, its currency in words, the week's end as a date */
  const kindName = it => T('store.kind.' + it.kind);
  const curWord = q => (q.cur === 'eclats' ? EC.tx('name', lang()) : T('store.cur.credits'));
  const weekDate = () => { try { return new Intl.DateTimeFormat(lang(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(week.end - 60000)); } catch { return new Date(week.end - 60000).toLocaleString(); } };
  const legend = () => el('p', { class: 'fzs-legend', 'data-fid': 'shop:legend' },
    el('span', null, el('b', { class: 'fzs-lg-cr', text: '₡' }), ' ', T('store.legendCr')), el('span', null, EC.iconEl(), ' ', T('store.legendEc')), el('span', null, el('b', { class: 'fzs-lg-pass', text: T('store.passMark') }), ' ', T('store.legendPass')),
    el('span', { class: 'fzs-fair', 'data-fid': 'shop:fair', text: T('store.fair') }));       // [no-p2w] « Toutes les armes sont disponibles pour tout le monde. La boutique ne vend que de l'apparence. »
  function drawTabs() {
    tabsEl.replaceChildren(...TABS.map(([id, key]) => el('button', { type: 'button', class: 'fzs-tab', role: 'tab', 'aria-selected': st.tab === id ? 'true' : 'false', 'data-fid': `shop:tab:${id}`, onclick: () => { if (st.tab !== id) { st.tab = id; st.filter = 'all'; st.status = 'all'; sfx('ui'); draw(); syncPreview(); } } }, T(key))));
    tabsEl.onkeydown = e => { const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!step) return; e.preventDefault(); const i = TABS.findIndex(t => t[0] === st.tab), nx = TABS[(i + step + TABS.length) % TABS.length][0]; st.tab = nx; st.filter = 'all'; st.status = 'all'; draw(); syncPreview(); tabsEl.querySelector(`[data-fid="shop:tab:${nx}"]`)?.focus(); };
  }
  function drawBalance() {
    balEl.replaceChildren(el('span', { class: 'fzs-lvl', text: T('store.level', { n: profile.level }) }), el('span', { class: 'fzs-cr', 'data-fid': 'shop:credits' }, el('small', { text: T('store.balance') }), el('b', { text: `${num(profile.data.cr)} ₡` })),
      el('span', { class: 'fzs-ec', 'data-fid': 'shop:eclats', 'aria-label': EC.tx('balAria', lang(), { n: num(EC.balanceOf(profile)) }) }, el('small', { text: EC.tx('name', lang()) }), el('b', null, EC.amountEl('eclats', EC.balanceOf(profile), lang()), el('button', { type: 'button', class: 'fzs-ecplus', 'data-fid': 'shop:eclats-plus', 'aria-label': EC.tx('get', lang()), title: EC.tx('get', lang()), onclick: getEclats }, '+'))));
  }
  let countEl = null;
  const resultsEl = el('div', { class: 'fzs-results' });       // [shop-groups] the sections under the controls: redrawn alone by the sort and the search (the search box keeps the focus)
  function drawList() {
    if (gv && gvSafe(() => gv.drawPage(), false)) return;       // [shop-groups] a model's page: all its variants
    // rc8: two labelled controls (Catégorie: chips | Afficher: a segmented switch with the count) and an empty state that says why, with Tout afficher
    const top = listEl.scrollTop, cats = filters(), sx = listEl.querySelector('.is-cat .fzs-chips')?.scrollLeft || 0;
    const again = fid => { drawList(); listEl.querySelector(`[data-fid="${fid}"]`)?.focus({ preventScroll: true }); };       // the pressed control keeps the focus (keyboard, pad)
    const chip = (group, id, label) => el('button', { type: 'button', class: 'fzs-chip', 'aria-pressed': st[group] === id ? 'true' : 'false', 'data-fid': `shop:${group}:${id}`, onclick: () => { st[group] = id; sfx('ui'); again(`shop:${group}:${id}`); } }, label);
    const seg = (id, label) => el('button', { type: 'button', 'aria-pressed': st.status === id ? 'true' : 'false', 'data-fid': `shop:status:${id}`, onclick: () => { st.status = id; sfx('ui'); again(`shop:status:${id}`); } }, label);
    const bar = el('div', { class: 'fzs-filters' },
      ...(cats.length ? [el('div', { class: 'fzs-frow is-cat', role: 'group', 'aria-label': T('store.catLabel') }, el('span', { class: 'fzs-flabel', text: T('store.catLabel') }), el('div', { class: 'fzs-chips' }, chip('filter', 'all', T('store.catAll')), ...cats.map(c => chip('filter', c[0], c[1]))))] : []),
      el('div', { class: 'fzs-frow' }, el('span', { class: 'fzs-flabel', text: T('store.showLabel') }),
        el('div', { class: 'fzs-chips' }, el('div', { class: 'fzs-seg', role: 'group', 'aria-label': T('store.showLabel') }, seg('all', T('store.statusAll')), seg('buy', T('store.statusBuy')), seg('owned', T('store.statusOwned'))),
          countEl = el('span', { class: 'fzs-count', 'data-fid': 'shop:count', 'aria-live': 'polite' }))));
    if (gv && gv.on(st.tab)) { const tb = gvSafe(() => gv.toolbar(), null); if (tb) bar.append(tb); }       // [shop-groups] Trier (Rareté / Prix / Nom / Nouveautés) + the search
    fillResults();
    listEl.replaceChildren(
      ...(st.tab !== 'weekly' ? [el('div', { class: 'fzs-intro' }, el('p', { 'data-fid': 'shop:intro', text: T('store.intro.' + st.tab) }), legend())] : []),       // replaceChildren would print a null
      bar, resultsEl);
    listEl.scrollTop = top; if (sx) { const sc = bar.querySelector('.is-cat .fzs-chips'); if (sc) sc.scrollLeft = sx; }       // phone: the category strip stays where it was
  }
  /** The list's sections (or its empty state) for the tab, its filters and the search, and the count. */
  function fillResults() {
    const items = visible(), grouped = !!(gv && gv.on(st.tab)), reset = () => { st.filter = 'all'; st.status = 'all'; sfx('ui'); drawList(); listEl.querySelector('[data-fid="shop:status:all"]')?.focus({ preventScroll: true }); };
    const empty = () => el('div', { class: 'fzs-empty', 'data-fid': 'shop:empty' }, el('p', { text: emptyWhy() }),
      st.filter !== 'all' || st.status !== 'all' ? el('button', { type: 'button', class: 'fzs-reset', 'data-fid': 'shop:showall', onclick: reset }, T('store.showAll')) : null);
    // [menus-0112] clear sections: the week = À la une, then one section per kind; finishes, outfits and sets = on sale, then the season pass's (not for sale)
    const section = (title, list, fid, extra) => el('section', { class: `fzs-sec${extra ? ' ' + extra : ''}`, 'data-fid': fid }, el('h4', { class: 'fzs-sech' }, el('span', { text: title }), el('small', { text: list.length === 1 ? T('store.count1') : T('store.count', { n: list.length }) })), el('div', { class: 'fzs-grid' }, list.map(card)));
    const saleOf = (title, list) => (grouped ? gvSafe(() => gv.grid(title, list), null) : null) || (title ? section(title, list, 'shop:sec:sale') : el('div', { class: 'fzs-grid' }, list.map(card)));       // [shop-groups] one card per model
    let body;
    if (!items.length) body = [grouped && gv.query() ? gv.noMatch() : empty()];
    else if (st.tab === 'weekly') {
      const feat = items.filter(it => it.key === week.featured), rest = items.filter(it => it.key !== week.featured);
      body = [feat.length ? section(T('store.featured'), feat, 'shop:sec:featured', 'is-feat') : null,
        ...['outfit', 'finish', 'set'].map(k => { const l = rest.filter(it => it.kind === k); return l.length ? section(T('store.tab.' + (k === 'finish' ? 'finishes' : k + 's')), l, 'shop:sec:' + k) : null; })].filter(Boolean);
    } else {
      const sale = items.filter(it => !it.q.notSold), pass = items.filter(it => it.q.notSold && !it.q.exclusive && !frontItem(it.q)), excl = items.filter(it => it.q.exclusive);       // [champion-s1] exclusives: their own section, last
      const front = items.filter(it => it.q.notSold && frontItem(it.q));       // [boutique-doublons] the front's camp camos: their own section, after the pass
      body = pass.length || excl.length || front.length ? [sale.length ? saleOf(T('store.secSale'), sale) : null, pass.length ? section(T('store.secPass'), pass, 'shop:sec:pass', 'is-pass') : null, front.length ? section(T('store.secFront'), front, 'shop:sec:front', 'is-pass') : null, excl.length ? section(pickLang(EXCLUSIVE_TEXT.group, lang()), excl, 'shop:sec:exclusive', 'is-excl') : null].filter(Boolean) : [saleOf(null, items)];
    }
    resultsEl.replaceChildren(...body);
    if (countEl) countEl.textContent = !items.length ? '' : grouped ? gvSafe(() => gv.countText(items), '') : items.length === 1 ? T('store.count1') : T('store.count', { n: items.length });
  }
  function action(it) {
    const q = it.q, out = [];
    const owned = q.owned;
    const eq = (label, fn, fid = 'shop:equip') => el('button', { type: 'button', class: 'fzs-btn pri', 'data-fid': fid, onclick: () => { if (fn()) { sfx('ui'); changed(); } } }, label);
    if (owned) {
      if (it.kind === 'weapon') out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.equip'), () => profile.equip('weapon', it.id)));
      else if (it.kind === 'gear') out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.equip'), () => profile.gxEquip(it.id)));
      else if (it.kind === 'melee') {       // [armes-1p] worn on the knife; RETIRER goes back to the Lame K-1
        out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.equip'), () => profile.equipMelee(it.id)));
        if (profile.meleeOf && profile.meleeOf()) out.push(el('button', { type: 'button', class: 'fzs-btn', 'data-fid': 'shop:remove', onclick: () => { if (profile.equipMelee(null)) { sfx('ui'); changed(); } } }, T('store.remove')));
      }
      else if (it.kind === 'finish') {
        out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.applyOn'), () => profile.equipFin(st.target, it.id)));
        if (profile.data.cos.w[st.target]) out.push(el('button', { type: 'button', class: 'fzs-btn', 'data-fid': 'shop:remove', onclick: () => { if (profile.equipFin(st.target, null)) { sfx('ui'); changed(); } } }, T('store.remove')));
      } else if (it.kind === 'outfit') out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.wear'), () => profile.wearOutfit(it.id)));
      else out.push(isOn(it) ? el('button', { type: 'button', class: 'fzs-btn done', disabled: true, 'data-fid': 'shop:equip' }, T('store.equipped')) : eq(T('store.equipSet'), () => { const ok = profile.wearOutfit(it.set.outfit); profile.equipFin(profile.data.primary, it.set.finishes[0]); const sec = it.set.finishes[1] || it.set.finishes[0]; profile.equipFin(profile.data.secondary, sec); return ok; }));
    } else if (q.exclusive) {       // [champion-s1] never sold: where it comes from, locked
      out.push(el('p', { class: 'fzs-desc fzs-excl', 'data-fid': 'shop:exclusive-only' }, lockEl(), el('span', { text: `${exclusiveLabel(it.f || it.o, lang())}. ${pickLang(EXCLUSIVE_TEXT.locked, lang())}` })));
    } else if (q.notSold && plusItem(q)) {       // [front-plus] a FRONT+ camo: where it comes from (no pass button)
      out.push(el('p', { class: 'fzs-desc fzs-pass', 'data-fid': 'shop:plusonly', text: pickLang(PLUS_ONLY, lang()) }));
    } else if (q.notSold && frontItem(q)) {       // [boutique-doublons] a living-front camo: where it comes from (no pass button)
      out.push(el('p', { class: 'fzs-desc fzs-pass', 'data-fid': 'shop:frontonly', text: T('store.frontOnly', { n: frontSeason(q) }) }));
    } else if (q.notSold) {       // [menus-0112] a pass item: where it comes from, and the way to the pass
      out.push(el('p', { class: 'fzs-desc fzs-pass', 'data-fid': 'shop:passonly', text: T('store.passOnly') }));
      const sp = seePass(); if (sp) out.push(el('button', { type: 'button', class: 'fzs-btn fzs-seepass', 'data-fid': 'shop:see-pass', onclick: () => { sfx('ui'); sp(); } }, T('store.seePass')));
    }
    else if (!q.levelOk) out.push(el('button', { type: 'button', class: 'fzs-btn', disabled: true, 'data-fid': 'shop:buy' }, T('store.levelReq', { n: q.level })));
    else if (q.missing > 0) { out.push(el('button', { type: 'button', class: 'fzs-btn', disabled: true, 'data-fid': 'shop:buy' }, q.cur === 'eclats' ? EC.tx('missingShort', lang(), { n: num(q.missing) }) : T('store.missing', { n: num(q.missing) }))); if (q.cur === 'eclats') out.push(el('button', { type: 'button', class: 'fzs-btn pri fzs-getec', 'data-fid': 'shop:get-eclats', onclick: getEclats }, EC.tx('get', lang()))); }       // [eclats] not enough: the way to the packs
    else out.push(el('button', { type: 'button', class: 'fzs-btn pri fzs-buy', 'data-fid': 'shop:buy', onclick: () => askBuy(it) }, el('span', { text: T('store.buy') }), el('span', { class: 'fzs-buyp' }, ' · ', priceNode(q))));       // [menus-0112] the price on the button: ACHETER · 3 000 ₡
    if (owned && q.notSold && !q.exclusive && !mine(q) && !plusItem(q) && !frontItem(q)) { const sp = seePass(); if (sp) out.push(el('button', { type: 'button', class: 'fzs-btn fzs-seepass', 'data-fid': 'shop:see-pass', onclick: () => { sfx('ui'); sp(); } }, T('store.seePass'))); }       // test mode: a pass item equips, and still shows where it really comes from
    return out;
  }
  /** [3-couleurs] The detail's block of a Prestige outfit: « 3 coloris inclus », what one purchase gives (or that they are all yours), and one button
      per colourway that shows it in the 3D preview before buying (it becomes the selected item: once owned, PORTER wears that colourway). */
  function bundleBlock(it) {
    const q = it.q, ids = q.bundle, own = mine(q);
    const cw = id => {
      const o = outfitById(id); if (!o) return null;
      const c = cwColors(o), on = id === it.id, qo = profile.quote('outfit', id), has = mine(qo), worn = has && profile.outfitWorn(id);
      return el('button', { type: 'button', class: 'fzs-cw', 'aria-pressed': on ? 'true' : 'false', 'data-fid': 'shop:cw:' + id, title: outLabel(o), 'aria-label': `${outLabel(o)}${has ? ' · ' + T('store.owned') : ''}`, onclick: () => pickColorway(id) },
        el('i', { 'aria-hidden': 'true', style: `--a:${hex(c[1])};--b:${hex(c[2])};--c:${hex(c[0])}` }),
        el('span', null, el('b', { text: o.colorway || outLabel(o) }), el('small', { class: has ? 'own' : '', text: worn ? T('store.equipped') : has ? '✓ ' + T('store.owned') : on ? T('store.preview') : ' ' })));
    };
    return el('div', { class: 'fzs-bundle', 'data-fid': 'shop:bundle' }, bundleTag(ids, 'shop:bundle-mark'),
      el('p', { 'data-fid': 'shop:bundle-what', text: T(own ? 'store.bundleOwned' : 'store.bundleWhat', { n: ids.length }) }),
      el('small', { class: 'fzs-cwl', id: 'fzs-cwl', text: T('store.bundlePick') }),
      el('div', { class: 'fzs-cways', role: 'group', 'aria-labelledby': 'fzs-cwl', 'data-fid': 'shop:colorways' }, ids.map(cw)));
  }
  function pickColorway(id) {
    const key = st.tab === 'weekly' ? 'outfit:' + id : id;
    if (st.sel[st.tab] === key) return;
    st.sel[st.tab] = key; sfx('ui'); drawList(); drawDetail(); syncPreview();
    detailEl.querySelector(`[data-fid="shop:cw:${CSS_ESC(id)}"]`)?.focus({ preventScroll: true });
  }
  /** [menus-0112] « Voir le passe »: the menu's pass tab (deps.openPass), or back to the pass this shop was opened from. */
  const seePass = () => (typeof deps.openPass === 'function' ? deps.openPass : document.querySelector('[data-fid="pass:screen"]') ? close : null);
  function drawDetail() {
    const it = selected();
    if (!it) { detailEl.replaceChildren(view); return; }
    const q = it.q, r = it.rarity ? rarityOf(it.rarity) : null, kids = [view];
    // [menus-0112] what it is (kind · rarity), the price with its currency in words, or « Tu le possèdes », or where the pass gives it
    kids.push(el('div', { class: 'fzs-dhead' },
      el('div', null, el('span', { class: 'fzs-kind', 'data-fid': 'shop:kind' }, el('b', { text: kindName(it) }), r ? el('span', { class: 'fzs-rar', style: `--r:${r.color}`, text: pickLang(r.n, lang()) }) : null), el('h3', { text: it.name })),
      el('div', { class: 'fzs-dprice', 'data-fid': 'shop:price' }, q.set && q.set.saved > 0 ? el('s', null, EC.amountEl(q.cur, q.set.left, lang())) : null,
        q.notSold ? el('span', { class: q.exclusive ? 'fzs-excl' : 'fzs-pass', text: priceText(q) }) : mine(q) ? el('span', { class: 'fzs-mine', text: '✓ ' + T('store.youOwn') }) : priceNode(q),
        !q.notSold && !mine(q) && q.cost > 0 ? el('small', { class: 'fzs-curw', text: curWord(q) }) : null,
        q.test && q.cost > 0 && !q.notSold && !mine(q) ? el('small', { text: T('store.testPrice') }) : null)));
    if (it.kind === 'outfit' && q.bundle) kids.push(bundleBlock(it));       // [3-couleurs] « 3 coloris inclus » and the colourway picker
    kids.push(el('p', { class: 'fzs-what', 'data-fid': 'shop:what', text: q.exclusive ? exclusiveLabel(it.f || it.o, lang()) : q.notSold && Number.isInteger(q.passTier) ? `${T('store.what.' + it.kind)} ${T('store.passWhere', { n: q.passTier })}` : T('store.what.' + it.kind) }));
    if (st.tab === 'weekly') kids.push(el('p', { class: 'fzs-inweek', 'data-fid': 'shop:inweek' }, el('i', { 'aria-hidden': 'true' }), T('store.inWeek', { date: weekDate() })));
    if (gv) { const vl = gvSafe(() => gv.variantsLink(it), null); if (vl) kids.push(vl); }       // [shop-groups] « Voir les 4 variantes » of its model
    if (gv && it.kind === 'outfit' && typeof deps.openWardrobe === 'function') kids.push(el('button', { type: 'button', class: 'fzg-wrl', 'data-fid': 'shop:wardrobe', onclick: () => { sfx('ui'); const id = it.id; close(); deps.openWardrobe(id); } }, gv.label('wardrobe')));       // [shop-groups] « Voir dans la garde-robe » (TENUES, on this outfit)
    if (it.kind === 'weapon') kids.push(el('p', { class: 'fzs-desc', text: `${it.sub} · ${T('store.lvlShort', { n: q.level })}` }));
    if (it.kind === 'gear') kids.push(el('p', { class: 'fzs-desc', text: `${it.sub} · ${T('store.lvlShort', { n: q.level })} · ${GX.t('carry', lang())} ${it.g.carry}` }));
    if (it.kind === 'finish') {
      kids.push(el('label', { class: 'fzs-target' }, T('store.onWeapon'), el('select', { 'data-fid': 'shop:target', onchange: e => { st.target = e.target.value; drawDetail(); drawList(); syncPreview(); } },
        WEAPONS.filter(w => w.slot < 2).map(w => el('option', { value: w.id, selected: w.id === st.target, text: w.name })))));
    }
    if (it.kind === 'set') {
      const part = (name, owned, price) => el('li', null, el('span', { text: name }), el('span', { class: owned ? 'own' : '' }, owned ? T('store.owned') : q.cur === 'eclats' && currencyOf(price) !== 'eclats' ? EC.tx('included', lang()) : EC.amountEl(currencyOf(price), amountOf(price), lang())));       // [eclats] a credit part of an Éclats set comes with it
      kids.push(el('ul', { class: 'fzs-parts' }, part(outLabel(it.o), profile.ownsOutfit(it.set.outfit) && !q.test, outfitPrice(it.o)), it.set.finishes.map(f => part(finishName(finishById(f), lang()), profile.ownsFin(f) && !q.test, finishById(f).price))));
      if (q.set.saved > 0) kids.push(el('p', { class: 'fzs-desc', text: T('store.setSaving', { n: num(q.set.saved) }) }));
    }
    if (q.notSold) { /* a pass item: no price, nothing missing */ }
    else if (!q.owned && !q.levelOk) kids.push(el('p', { class: 'fzs-why', 'data-fid': 'shop:why', text: T('store.levelReq', { n: q.level }) }));
    else if (!q.owned && q.missing > 0) kids.push(el('p', { class: 'fzs-why', 'data-fid': 'shop:why', text: q.cur === 'eclats' ? EC.tx('missing', lang(), { n: num(q.missing) }) : T('store.missing', { n: num(q.missing) }) }));
    kids.push(el('div', { class: 'fzs-acts' }, action(it)));
    detailEl.replaceChildren(...kids);
  }
  /* [menus-0112] the week's band (« Cette semaine » only), above the list and the detail: what is on sale, until when (a date), a live countdown
     (days, hours, minutes, seconds, read from the clock), how many items, and what the currencies are */
  const weekEl = el('section', { class: 'fzs-wband', 'data-fid': 'shop:week', 'aria-labelledby': 'fzs-wb-t' });
  const clockParts = {};
  function drawWeek() {
    weekEl.hidden = st.tab !== 'weekly';
    if (weekEl.hidden) return;
    const unit = (k, u) => [clockParts[k] = el('b', { text: '00' }), el('i', { text: T('store.unit' + u) })];
    weekEl.replaceChildren(
      el('div', { class: 'fzs-wl' }, el('small', null, el('i', { class: 'fzs-wmark', 'aria-hidden': 'true' }), T('store.weekBand')),
        el('h3', { id: 'fzs-wb-t', text: T('store.weekUntil', { date: weekDate() }) }),
        el('p', { text: T('store.weekHow', { n: week.keys.length }) }), legend()),
      el('div', { class: 'fzs-wr', role: 'timer', 'aria-live': 'off' }, el('small', { text: T('store.weekEnds') }),
        el('div', { class: 'fzs-clock', 'data-fid': 'shop:countdown', 'aria-label': countdown() }, unit('d', 'D'), unit('h', 'H'), unit('m', 'M'), unit('s', 'S'))));
    tickClock();
  }
  function tickClock() {
    if (!clockParts.s || !clockParts.s.isConnected) return;
    const ms = Math.max(0, week.end - Date.now()), s = Math.floor(ms / 1000), pad = n => String(n).padStart(2, '0');
    const v = { d: String(Math.floor(s / 86400)), h: pad(Math.floor(s / 3600) % 24), m: pad(Math.floor(s / 60) % 60), s: pad(s % 60) };
    for (const k of ['d', 'h', 'm', 's']) if (clockParts[k].textContent !== v[k]) clockParts[k].textContent = v[k];
    const c = clockParts.s.parentElement; if (c && s % 60 === 0) c.setAttribute('aria-label', countdown());
  }
  function draw() { drawTabs(); drawBalance(); drawWeek(); drawList(); drawDetail(); }
  function changed() { draw(); syncPreview(true); if (onChange) { try { onChange(); } catch (e) { console.warn('[shop] change', e); } } }
  function pick(id) {
    if (st.sel[st.tab] === id) return; st.sel[st.tab] = id; sfx('ui'); drawList(); drawDetail(); syncPreview(); const b = listEl.querySelector(`[data-fid$=":${CSS_ESC(id)}"]`); if (b) b.focus({ preventScroll: true });
    try { if (matchMedia('(max-width:820px)').matches) detailEl.scrollIntoView({ block: 'start', behavior: stillFx() ? 'auto' : 'smooth' }); } catch { /* old browser */ }       // [menus-0112] phone: the detail (and its buy button) sits above the list, bring it into view
  }
  const CSS_ESC = s => String(s).replace(/["\\]/g, '');
  function toast(text, bad) { root.querySelector('.fzs-toast')?.remove(); clearTimeout(toastT); const n = el('div', { class: `fzs-toast${bad ? ' bad' : ''}`, role: 'status', 'data-fid': 'shop:toast', text }); root.append(n); toastT = setTimeout(() => n.remove(), 3200); }

  /* ---------- purchase ---------- */
  function closeDlg() { if (!dlg) return; const d = dlg; dlg = null; d.node.remove(); root.querySelector('[data-fid="shop:buy"]')?.focus({ preventScroll: true }); }
  function askBuy(it) {
    if (dlg) return;
    const token = profile.newToken(), q = profile.quote(it.kind, it.id, it.set); let paying = false;
    if (!q.can) { draw(); return; }
    const yes = el('button', { type: 'button', class: 'fzs-btn pri', 'data-fid': 'shop:confirm', onclick: async () => {
      if (paying) return; paying = true; yes.disabled = true;
      let r; try { r = await profile.purchase({ kind: it.kind, id: it.id, set: it.set, token }); } catch (e) { console.warn('[shop] purchase', e); r = { ok: false, reason: 'error' }; }
      if (closed) return; closeDlg();
      if (r.ok) { sfx('buy'); toast(q.bundle && it.o ? T('store.boughtBundle', { item: it.o.name, n: q.bundle.length }) : T('store.bought', { item: it.name })); }       // [3-couleurs] « DRAGON acheté : les 3 coloris sont à toi »
      else if (r.reason === 'credits') toast(T('store.missing', { n: num(r.missing) }), true);
      else if (r.reason === 'eclats') toast(EC.tx('missing', lang(), { n: num(r.missing) }), true);
      else if (r.reason === 'level') toast(T('store.levelReq', { n: r.level }), true);
      else if (r.reason === 'owned') toast(T('store.owned'));
      else if (r.reason === 'offline') toast(EC.tx('offline', lang()), true);       // [paiement-reel] the server wallet could not be reached
      else if (r.reason === 'price') toast(EC.tx('priceChanged', lang(), { n: num(r.price | 0) }), true);
      else if (r.reason === 'busy_server' || r.reason === 'server' || r.reason === 'auth' || r.reason === 'not_eclats' || r.reason === 'season') toast(EC.tx('srvErr', lang()), true);
      else if (r.reason !== 'busy') toast(T('store.failed'), true);
      changed();
      if (r.ok) root.querySelector('[data-fid="shop:equip"]:not([disabled])')?.focus({ preventScroll: true });       // [menus-0112] bought: the next step is to equip it
    } }, T('store.confirmFor', { price: EC.amountText(q.cur, q.cost, lang()) }));
    const no = el('button', { type: 'button', class: 'fzs-btn', 'data-fid': 'shop:cancel', onclick: closeDlg }, T('store.cancel'));
    // [menus-0112] the confirmation says what you buy (picture, kind, rarity), its price and currency in words, your balance before and after
    const bal = q.cur === 'eclats' ? EC.balanceOf(profile) : profile.data.cr, r = it.rarity ? rarityOf(it.rarity) : null, cw = curWord(q);
    const node = el('div', { class: 'fzs-dlg', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': T('store.confirmTitle'), 'data-fid': 'shop:dialog', onclick: e => { if (e.target === node) closeDlg(); } },
      el('div', { class: 'fzs-dbox' }, el('h3', { text: T('store.confirmTitle') }),
        el('div', { class: 'fzs-dwhat' }, picture(it), el('div', null, el('b', { text: q.bundle && it.o ? it.o.name : it.name }), el('span', { class: 'fzs-kind' }, el('b', { text: kindName(it) }), r ? el('span', { class: 'fzs-rar', style: `--r:${r.color}`, text: pickLang(r.n, lang()) }) : null),
          q.bundle ? bundleTag(q.bundle, 'shop:confirm-bundle') : null)),       // [3-couleurs] the outfit, with all its colourways
        q.bundle ? el('p', { class: 'fzs-dnote', 'data-fid': 'shop:confirm-bundle-list', text: `${T('store.bundleWhat', { n: q.bundle.length })} (${q.bundle.map(x => { const o = outfitById(x); return o ? o.colorway || outLabel(o) : x; }).join(' · ')})` }) : null,
        el('div', { class: 'fzs-sum' }, el('span', null, T('store.cost'), ' · ', el('small', { class: 'fzs-curw', text: cw })), el('b', { class: 'tot', text: EC.amountText(q.cur, q.cost, lang()) }),
          el('span', { text: T('store.yourBal') }), el('b', { text: EC.amountText(q.cur, bal, lang()) }),
          el('span', { text: T('store.after') }), el('b', { text: EC.amountText(q.cur, bal - q.cost, lang()) })),
        el('p', { class: 'fzs-dnote', text: T('store.buyNote') }),
        q.cur === 'eclats' ? el('p', { class: 'fzs-dnote' }, el('a', { href: EC.cgvHref(lang()), target: '_blank', rel: 'noopener', 'data-fid': 'shop:cgv', style: 'color:inherit;text-decoration:underline', text: EC.tx('cgvShop', lang()) })) : null,       // [paiement-reel]
        el('div', { class: 'fzs-acts' }, yes, no)));
    dlg = { node }; root.append(node); yes.focus({ preventScroll: true });
  }

  /* ---------- open and close ---------- */
  const close = () => { if (closed) return; closed = true; live = null; offShape(); clearInterval(cdTimer); clearTimeout(previewTimer); clearTimeout(toastT); load++; dropPreview(); if (offLoad) offLoad(); if (offProfile) offProfile(); if (glCanvas) { glCanvas.removeEventListener('webglcontextlost', onLost); glCanvas.removeEventListener('webglcontextrestored', onBack); } document.removeEventListener('keydown', onKey, true); if (gv) gvSafe(() => gv.dispose()); root.remove(); if (onClose) onClose(); };
  const onKey = e => { if (e.key !== 'Escape' || document.querySelector('.fz-ecs')) return; e.stopPropagation(); e.preventDefault(); if (dlg) closeDlg(); else if (gv && gvSafe(() => gv.escape(), false)) { /* [shop-groups] the search cleared, or back from a model's page */ } else close(); };
  document.addEventListener('keydown', onKey, true);
  if (engine && engine.on) { try { offLoad = engine.on('loading', ev => { if (ev && ev.active) close(); }); } catch { /* optional */ } }
  const offProfile = profile.on(() => { if (!closed && !dlg) { drawBalance(); } });
  root.append(el('div', { class: 'fzs-top' }, el('button', { type: 'button', class: 'fzs-back', 'data-fid': 'shop:close', onclick: close }, T('store.back')), el('h2', { text: T('store.title') }), tabsEl, balEl));       /* [ui] RETOUR on the left (player, 28/11) */ if (TEST_UNLOCK_ALL) root.append(el('p', { class: 'fzs-test', style: 'margin:0', 'data-fid': 'shop:testnote' }, el('b', { text: T('store.testMark') }), ' · ', T('store.testNote')));
  root.append(weekEl, el('div', { class: 'fzs-body' }, listEl, detailEl));
  /* countdown to Monday 00:00 (local), read from the clock every second while the week's band is on screen; a new week while the shop is open redraws it */
  function countdown() { const ms = Math.max(0, week.end - Date.now()), m = Math.floor(ms / 6e4); return T('store.renew', { d: Math.floor(m / 1440), h: Math.floor(m / 60) % 24, m: m % 60 }); }
  const cdTimer = setInterval(() => {
    if (closed) return;
    if (Date.now() >= week.end) { refreshWeek(); drawWeek(); if (st.tab === 'weekly') { st.sel.weekly = week.featured; drawList(); drawDetail(); syncPreview(); } return; }
    if (st.tab === 'weekly' && !document.hidden) tickClock();
  }, 1000);
  const KIND = { finishes: 'finish', outfits: 'outfit', sets: 'set', weekly: 'weekly', melee: 'melee' };       // [no-p2w] weapons and gear are not shop tabs any more
  /** Opens a tab on one item (the season pass uses it to show its rewards in the 3D preview). Returns false for an unknown tab or item. */
  function focusOn(fo) {
    if (closed || !fo || !KIND[fo.tab] || !itemOf(fo.tab, fo.id)) return false;
    if (fo.tab === 'weekly' && !week.keys.includes(fo.id)) return false;       // [vitrine] the home tile: this week's item, in the weekly tab
    st.tab = fo.tab; st.filter = 'all'; st.status = 'all'; st.sel[fo.tab] = fo.id; if (gv) gvSafe(() => gv.reveal(fo.tab, fo.id, !fo.inShop)); draw(); syncPreview(true);       // [shop-groups] an outfit or a finish: its model's page
    const it = itemOf(fo.tab, fo.id);
    listEl.querySelector('[data-fid="shop:item:' + it.kind + ':' + CSS_ESC(it.id) + '"]')?.scrollIntoView({ block: 'nearest' });
    return true;
  }
  /* [shop-groups] the models of TENUES and REVÊTEMENTS (shop-groups-ui.js), lent what they draw with; any failure leaves the flat list */
  if (gvMod) gv = gvSafe(() => gvMod.createGroupView({ el, T, lang, st, root, listEl, sfx, EC, scopeCss, rarityOf, pickLang,
    outfits: allOutfits, finishes: () => FINISHES, melee: () => meleeCatalogue(lang()), outfitName, outLabel, finishLabel: f => finishName(f, lang()), outfitRarity,
    quote: (kind, id) => profile.quote(kind, id), mine, isOn, itemOf, card, picture, priceNode, pick, focus: focusOn, sets: () => sets, week: () => week, fresh: () => fresh,
    hasPicture: (kind, x) => (kind === 'outfit' ? outfitShots.has(x.id) : !(x.source && !x.picture)), weapons: () => weaponList().map(w => ({ id: w.id, name: w.name })), weaponPic: shotUrl,
    target: () => st.target, primary: () => profile.data.primary, secondary: () => profile.data.secondary, setTarget: id => { st.target = id; drawList(); drawDetail(); syncPreview(); },
    drawList, drawDetail, syncPreview, redrawResults: fillResults, bundleTag }), null);       // [3-couleurs] bundleTag: « 3 coloris inclus » on a Prestige model's card and page
  if (deps.focus && KIND[deps.focus.tab] && itemOf(deps.focus.tab, deps.focus.id) && (deps.focus.tab !== 'weekly' || week.keys.includes(deps.focus.id))) { st.tab = deps.focus.tab; st.sel[deps.focus.tab] = deps.focus.id; if (gv) gvSafe(() => gv.reveal(st.tab, deps.focus.id)); }
  document.body.append(root); draw();
  { const b = root.querySelector('[data-fid="shop:close"]'); if (b && b.offsetParent !== null) b.focus({ preventScroll: true }); else root.querySelector('.fzs-tab[aria-selected=true]')?.focus({ preventScroll: true }); }       // [menus-0112] RETOUR is hidden under the menu's bar: the open tab gets the focus
  syncPreview(true);
  live = { close, focus: focusOn, get state() { return st; }, get week() { return week; }, get poolKeys() { return pool.map(x => x.key).sort(); }, redraw: draw, get previewKey() { return curKey; }, get previewStats() { return cur && cur.obj.stats ? cur.obj.stats : null; }, get previewShape() { return cur ? { canvas: [canvas.width, canvas.height], aspect: typeof cur.obj.aspect === 'number' ? cur.obj.aspect : canvas.width / canvas.height } : null; }, gearIds: () => GEAR_MODEL_IDS.slice(),
    /* [shop-groups] tests and tools: the models of a tab in the shown order, the open model's page */ models: tab => (gv ? gvSafe(() => gv.models(tab), null) : null), get modelPage() { return gv ? gv.page : null; } };
  return live;
}
