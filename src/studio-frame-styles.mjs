export const studioFrameStyles = `
.studio-page{background:#f6f8fc;--accent:#255be6;--text:#172945;--muted:#607087;--line:#e3e8f0}
.studio-page > main{padding:0;max-width:none}
.studio-page > main > header{display:none}
.studio-page #message{margin:0;padding:0 1rem}
.studio-page #message:not(:empty){position:fixed;z-index:60;right:1rem;bottom:1rem;padding:.8rem 1rem;background:#fff;border:1px solid #e3e8f0;border-radius:.6rem;box-shadow:0 4px 20px #14274a26;max-width:min(26rem,calc(100vw - 2rem))}
.studio-login{max-width:38rem;margin:10vh auto;padding:1.25rem}
.studio-frame{--navy:#14274a;--blue:#255be6;--sun:#f5ce57;--sidebar-width:246px;color:#172945;min-height:100vh}
.studio-frame{display:grid;grid-template-columns:var(--sidebar-width) minmax(0,1fr)}
.studio-frame h1{font-size:clamp(2rem,4vw,2.85rem);letter-spacing:-.055em;font-weight:780}
.studio-skip{position:fixed;top:-6rem;left:1rem;z-index:99;background:white;padding:.75rem}
.studio-skip:focus{top:1rem}
.studio-frame aside{background:var(--navy);color:white;position:sticky;top:0;height:100dvh;overflow:auto;padding:31px 18px 22px}
.studio-brand{display:flex;align-items:center;gap:12px;padding:0 8px}
.studio-mark{flex:none;display:grid;place-items:center;width:52px;height:55px;border-radius:13px 13px 20px 13px;background:var(--sun);color:var(--navy);font-size:2rem;font-weight:900;letter-spacing:-.09em}
.studio-brand strong{font-size:1.12rem;overflow-wrap:anywhere;display:block}
.studio-brand small{color:#b6c4df;font-size:.67rem;font-weight:700;letter-spacing:.11em}
.studio-season{display:flex;justify-content:space-between;margin:26px 8px 18px;padding:10px 11px;background:#ffffff0d;border:1px solid #ffffff1a;border-radius:10px;font-size:.87rem}
.studio-season span{color:#c6d3ed}
.studio-frame aside nav{display:grid;gap:2px;margin:.45rem 0}
.studio-frame aside button{display:flex;align-items:center;gap:12px;width:100%;margin:0;padding:.65rem .8rem;background:transparent;color:#d7e1f3;border:0;text-align:left;font-size:.91rem;border-radius:.6rem}
.studio-frame aside button:hover{background:#ffffff14;color:#fff}
.studio-frame aside button[aria-current]{background:#eef3ff;color:#163f9e;font-weight:700}
.studio-frame aside svg{width:20px;height:20px;flex:none;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.studio-frame aside summary{padding:.65rem .8rem;color:#d7e1f3;cursor:pointer;font-size:.9rem}
.studio-frame aside details{margin-top:1rem;border-top:1px solid #ffffff21}
.studio-workspace,.studio-main{min-width:0}
.studio-topbar{min-height:74px;padding:.65rem clamp(1rem,4vw,42px);display:flex;align-items:center;justify-content:space-between;gap:1rem;background:#fff;border-bottom:1px solid #e3e8f0}
.studio-online{background:#e9f5ee;color:#196c52;border-radius:2rem;padding:.4rem .8rem;font-size:.85rem;white-space:nowrap}
.studio-main{max-width:1560px;margin:auto;padding:clamp(1rem,4vw,42px)}
.studio-frame .studio{padding-block:0}
.studio-frame .studio-intro{position:relative;overflow:hidden;isolation:isolate;color:#fff;border:none;background:var(--navy);padding:30px 34px;margin-bottom:1.5rem;border-radius:20px;min-height:190px}
.studio-frame .studio-intro::before,.studio-frame .studio-intro::after{content:'';position:absolute;z-index:-1}
.studio-frame .studio-intro::before{right:7%;top:-40px;width:205px;height:205px;background:var(--sun);border-radius:50%}
.studio-frame .studio-intro::after{right:-40px;bottom:-123px;width:470px;height:250px;border-radius:50% 50% 0 0;background:var(--blue);transform:rotate(-12deg)}
.studio-frame .studio-intro h4{max-width:62%;font-size:clamp(1.45rem,3vw,2.2rem);line-height:1.13}
.studio-frame .studio-intro p{max-width:62%;color:#e6eeff}
.studio-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.8rem;margin-block:0 1rem}
.studio-metrics>div{background:white;border:1px solid #e3e8f0;border-radius:.9rem;padding:1rem}
.studio-metrics span{display:block;color:#607087;font-size:.85rem}
.studio-metrics strong{display:block;font-size:1.55rem;font-weight:750;margin-top:.25rem}
.studio-hero-number{position:absolute;right:9%;bottom:16px;font-size:clamp(4rem,9vw,7.8rem);font-weight:850;letter-spacing:-.1em;line-height:1;color:#fff}
.studio-menu-toggle{display:none}
@media(max-width:850px){
  .studio-frame{display:block}
  .studio-frame aside{display:none;position:fixed;z-index:30;top:58px;left:0;bottom:0;height:auto;width:min(85vw,var(--sidebar-width));box-shadow:8px 0 22px #14274a40}
  .studio-frame aside.is-open{display:block}
  .studio-topbar{min-height:58px;position:sticky;top:0;z-index:31;padding:.35rem .7rem;gap:.45rem;font-size:.85rem}
  .studio-menu-toggle{display:block;margin:0;padding:.45rem .6rem}
  .studio-frame .studio-intro{padding:1.15rem;min-height:155px}
  .studio-frame .studio-intro::before{width:110px;height:110px;right:-18px;top:-24px}
  .studio-frame .studio-intro::after{width:220px;height:150px;right:-70px;bottom:-62px}
  .studio-frame .studio-intro h4,.studio-frame .studio-intro p{max-width:68%}
  .studio-hero-number{right:6%;bottom:14px;font-size:3.6rem}
}
@media print{.studio-frame{display:block}.studio-frame aside,.studio-topbar{display:none!important}.studio-main{padding:0}}
`;
