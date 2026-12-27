export const styles = `
body{margin:0}
.vern{--ink:#1b2128;--muted:#616b76;--line:#dde1e5;--accent:#145b49;color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;min-height:100svh;background:#fff}
.vern *{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#bfc5ca transparent}
.vern :is(input,button,select){font:inherit;color:inherit}
.vern :is(button,select){cursor:pointer}
.vern button{border:0;background:none;padding:0;font-weight:550}
.vern :focus-visible{outline:2px solid #137761;outline-offset:3px}
.vern button:disabled{cursor:wait}
.vern h1{font-size:26px;line-height:1.25;letter-spacing:-.035em;font-weight:650;margin:0;overflow-wrap:anywhere}
.vern .v-brand{display:flex;align-items:center;gap:9px;font-weight:680;font-size:20px;letter-spacing:-.04em;overflow-wrap:anywhere}
.v-brand svg{color:var(--accent);flex:none}
.v-auth{min-height:100svh;display:grid;place-items:center;padding:36px 24px max(36px,8svh);background:#f8f9f8}
.v-box{width:min(100%,396px);min-width:0;background:white;padding:34px 36px 28px;border:1px solid var(--line);border-radius:14px}
.v-box h1{margin:30px 0 22px}
.v-box form,.v-member{display:grid;gap:18px}
.vern :is(label,.v-field){display:grid;gap:6px;font-size:14px;font-weight:550;min-width:0}
.vern :is(input,select){width:100%;min-width:0;border:1px solid #c8cfd2;border-radius:7px;height:44px;padding:0 12px;background:white;font-size:16px;font-weight:400}
.vern input:focus{outline:2px solid var(--accent);outline-offset:-1px}
.v-password{position:relative}
.v-password input{padding-right:46px}
.vern .v-password button{position:absolute;right:1px;top:1px;width:42px;height:42px;display:grid;place-items:center;color:var(--muted)}
.vern .v-primary{background:var(--accent);border-radius:7px;color:#fff;min-height:42px;padding:0 17px}
.vern .v-primary:hover{background:#104637}
.v-box .v-primary{margin-top:6px;height:44px}
.vern .v-text{font-size:14px;color:var(--accent);min-height:38px}
.vern .v-text:hover{text-decoration:underline}
.v-message{font-size:14px;min-height:26px;padding-top:7px;line-height:19px;color:var(--accent)}
.vern .v-error{color:#a33224}
.v-switch{display:block;margin:0 auto}
.v-wrap{max-width:1016px;margin:auto;padding:0 28px}
.vern header{border-bottom:1px solid var(--line)}
.v-bar,.v-heading,.v-actions,.vern nav{display:flex;align-items:center;gap:20px}
.v-bar{min-height:74px;flex-wrap:wrap;padding-block:12px}
.v-bar select{width:auto;max-width:38%;height:38px;font-size:14px}
.v-bar span{margin-left:auto;color:var(--muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:30%;font-size:14px}
.v-page{padding-block:32px}
.vern nav{border-bottom:1px solid var(--line);gap:24px;margin-bottom:32px;overflow:auto}
.vern a{color:var(--muted);text-decoration:none;font-weight:500;padding-block:12px}
.vern nav a{border-bottom:2px solid transparent}
.vern a[aria-current],.vern a:hover{color:var(--ink);border-color:currentColor}
.vern .v-link{display:block;border-bottom:1px solid var(--line)}
.v-heading{justify-content:space-between;min-height:44px}
.v-table{margin-top:22px;border:1px solid var(--line);border-radius:9px;overflow:auto}
.v-grid{display:grid;min-width:min-content;align-items:center}
.v-grid strong,.v-grid>span,.v-empty,.v-detail{padding:12px 16px;background:#f7f8f9;font-size:14px;color:var(--muted);font-weight:550;align-self:stretch;overflow-wrap:anywhere}
.v-empty,.v-detail,.vern .v-row{grid-column:1/-1;border-top:1px solid var(--line);font-weight:400}
.v-empty{background:white;text-align:center;padding:48px 16px}
.vern .v-row{display:grid;grid-template-columns:subgrid;text-align:left;align-items:center;min-height:52px}
.v-row:focus-visible{outline-offset:-3px}
.v-row span{padding:12px 16px;overflow-wrap:anywhere}
.v-row:hover,.v-link:hover{background:#f8f9f9}
.v-row[aria-expanded=true] svg{transform:rotate(90deg)}
.v-edit{display:flex;gap:16px;align-items:end;flex-wrap:wrap;margin-top:22px}
.v-edit label{flex:1 1 160px}
.v-member{max-width:380px;margin-top:24px}
.v-member span{color:var(--muted);font-size:14px}
@media(max-height:560px){
.v-auth{padding-block:16px}
.v-box{padding-block:24px 18px}
.v-box h1{margin:20px 0}
}
@media(max-width:680px){
.v-auth{background:white}
.v-box{padding:0;border:0;max-width:356px}
.v-wrap{padding-inline:20px}
.v-bar{gap:8px}
.v-bar select{order:3;width:100%;max-width:100%;font-size:16px}
.v-bar span{display:none}
.v-bar form{margin-left:auto}
.v-page{padding-block:18px}
.vern nav{margin-bottom:20px}
.v-edit label{flex-basis:100%}
}
`
