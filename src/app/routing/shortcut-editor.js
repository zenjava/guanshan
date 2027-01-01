import {keyChord,keyLabel,plainKey} from '../../engine/platform/browser/keyboard-bindings.js';

const layout=[
  ['Backquote',...'1234567890'.split('').map(n=>'Digit'+n),'Minus','Equal'],
  [...'QWERTYUIOP'.split('').map(n=>'Key'+n),'BracketLeft','BracketRight'],
  [...'ASDFGHJKL'.split('').map(n=>'Key'+n),'Semicolon','Quote','Backslash'],
  [...'ZXCVBNM'.split('').map(n=>'Key'+n),'Comma','Period','Slash'],
  ['ShiftLeft','ShiftRight','Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Backspace'],
];
export function bindShortcutEditor({shortcuts,refresh}) {
  const list=document.getElementById('shortcut-list');
  const status=document.getElementById('shortcut-status');
  const editor=document.getElementById('shortcut-editor');
  const swap=document.getElementById('shortcut-swap');
  const confirm=document.getElementById('shortcut-confirm');
  const shift=document.getElementById('shortcut-shift');
  const message=document.getElementById('shortcut-note');
  const grid=document.getElementById('shortcut-keyboard');
  const rows=[],sections=[];
  let recording,pending,modifier;
  function update() {
    for (const {action,buttons} of rows) {
      const pair=shortcuts.slots(action.id);
      buttons.forEach((button,i)=>{
        const text=keyLabel(pair[i]) || '未设置';
        button.textContent=text;
        button.dataset.empty=String(!pair[i]);
        button.setAttribute('aria-label',action.label+(i?'副键':'')+'，当前'+text+'，点击改键');
      });
    }
    refresh();
  }
  function isolate(on) {
    for (const child of editor.parentElement.children) {
      if (child!==editor) child.inert=on;
    }
  }
  function cancel() {
    const focus=recording?.button;
    recording=null;
    pending=modifier=undefined;
    status.textContent='';
    editor.hidden=true;
    isolate(false);
    focus?.focus({preventScroll:true});
  }
  function notice(text) {
    status.textContent=text;
    if (recording) message.textContent=text;
  }
  function select(code) {
    const {action,slot,current}=recording;
    pending=code;
    const {error,swap:canSwap}=shortcuts.preview(action.id,code,slot);
    swap.hidden=!canSwap;
    confirm.hidden=!!canSwap;
    confirm.disabled=!!error || code===current;
    shift.setAttribute('aria-pressed',String(!!code?.startsWith('Shift+')));
    for (const key of grid.querySelectorAll('button'))
      key.setAttribute('aria-pressed',String(key.dataset.code===code?.replace(/^Shift\+/,'')));
    const change=code?'新按键 '+keyLabel(code):'待清除';
    notice('当前 '+(keyLabel(current)||'未设置')+' → '+change+(error?'。'+error:''));
  }
  function assign(exchange=false) {
    const code=pending;
    if (!recording) return;
    const {action,slot}=recording;
    const {error,saved,swap:canSwap}=shortcuts.set(action.id,code,slot,exchange);
    if (error) {
      confirm.hidden=!!canSwap;
      confirm.disabled=true;
      swap.hidden=!canSwap;
      notice(error);
      return;
    }
    cancel();
    notice(action.label+' · '+(code?'已设为 '+keyLabel(code):'已清除')+(saved?'':'，浏览器无法保存设置。'));
    update();
  }
  function edit(action,slot,button) {
    modifier=null;
    recording={action,slot,button,current:shortcuts.slots(action.id)[slot]??null};
    confirm.hidden=false;
    confirm.disabled=true;
    for (const key of grid.querySelectorAll('button')) key.setAttribute('aria-pressed','false');
    document.getElementById('shortcut-label').textContent=action.label+' · '+(slot?'副键':'主键');
    shift.setAttribute('aria-pressed','false');
    swap.hidden=true;
    editor.hidden=false;
    isolate(true);
    notice('按下新按键，或点选下方键盘。Esc 取消。');
    document.getElementById('shortcut-cancel').focus({preventScroll:true});
  }
  function build() {
    if (rows.length) return;
    for (const [index,group] of shortcuts.groups.entries()) {
      const section=document.createElement('section');
      const title=document.createElement('h3');
      title.textContent=group.label;
      section.append(title);
      sections.push(section);
      list.append(section);
      for (const action of group.actions) {
        const row=document.createElement('div');
        row.className='shortcut-row';
        row.dataset.binding=action.id;
        const name=document.createElement('span');
        name.textContent=action.label;
        if(action.inScope){
          const hint=document.createElement('small');
          hint.textContent='持十八般兵器时，默认用 ⇧ '+keyLabel(action.keys[0]);
          name.append(hint);
        }
        row.append(name);
        const buttons=[0,1].map(slot=>{
          const button=document.createElement('button');
          button.type='button';
          button.className='shortcut-record';
          button.onclick=()=>edit(action,slot,button);
          row.append(button);
          return button;
        });
        section.append(row);
        rows.push({action,row,buttons,index});
      }
    }
    update();
  }
  for (const line of layout) {
    const row=document.createElement('div');
    grid.append(row);
    for (const key of line) {
      const button=document.createElement('button');
      button.type='button';
      button.dataset.code=key;
      button.textContent=keyLabel(key);
      button.onclick=()=>select(keyChord({code:key,shiftKey:shift.getAttribute('aria-pressed')==='true'}));
      row.append(button);
    }
  }
  shift.onclick=()=>shift.setAttribute('aria-pressed',String(shift.getAttribute('aria-pressed')!=='true'));
  confirm.onclick=()=>assign();
  swap.onclick=()=>assign(true);
  document.getElementById('shortcut-clear').onclick=()=>select(null);
  document.getElementById('shortcut-cancel').onclick=()=>{cancel();notice('')};
  document.getElementById('shortcut-reset').onclick=()=>{
    notice(shortcuts.reset()?'已恢复默认快捷键。':'已恢复默认，浏览器无法保存设置。');
    update();
  };
  return {
    cancel,
    get active(){return !!recording},
    begin(id){
      const item=rows.find(row=>row.action.id===id);
      if(item)edit(item.action,0,item.buttons[0]);
    },
    filter(index,match) {
      build();
      let count=0;
      for (const section of sections) section.hidden=true;
      for (const item of rows) {
        const {action,row}=item;
        row.hidden=(index>=0&&item.index!==index) || !match(action.label,shortcuts.label(action.id),action.id);
        if (!row.hidden) {count++;sections[item.index].hidden=false}
      }
      return count;
    },
    key(e) {
      if (e.code==='Tab') return;
      if (e.key==='Enter' && e.target?.closest?.('#shortcut-editor button')) return;
      e.preventDefault();
      if (e.repeat || !plainKey(e)) return;
      if (e.type==='keyup') {
        if (modifier && modifier===e.code) select(modifier);
        return;
      }
      if (e.code==='Escape') {cancel();notice('');return}
      if (e.code==='ShiftLeft'||e.code==='ShiftRight') {
        modifier=e.code;
        notice('继续按键以组合 Shift，松开则单独绑定。');
        return;
      }
      modifier=null;
      select(keyChord(e));
    },
  };
}
