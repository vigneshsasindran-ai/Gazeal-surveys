/* OFFLINE ONLY. Load only allowlisted price/calculator/table source, React and Babel.
 * Link and SurveyGuide are inert MOCKED harness components; no app/router/guide imports.
 * No browser, application services, environment files or network used.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '../..');
const nm = path.join(root, 'frontend/node_modules');
const babel = require(path.join(nm, '@babel/core'));
const React = require(path.join(nm, 'react'));
const {renderToStaticMarkup} = require(path.join(nm, 'react-dom/server'));
const parser = require(path.join(nm, '@babel/parser'));
const jsxPlugin = require(path.join(nm, '@babel/plugin-transform-react-jsx'));
const cjsPlugin = require(path.join(nm, '@babel/plugin-transform-modules-commonjs'));
const results=[];
const renderObservations=[];
function check(name, fn) {try {fn(); results.push({name,passed:true});} catch(e) {results.push({name,passed:false,error:String(e)});}}
function assert(value, message) {if(!value) throw new Error(message);}
const brands = ['', 'balgores','exp','da','hh'];
const helperPath='frontend/src/lib/survey-pricing.js';
const calculators = brands.map(b=>`frontend/src/components/ui/${b?b+'/':''}pricing-calculator${b?'-'+b:''}.jsx`);
const tables = brands.map(b=>`frontend/src/components/ui/${b?b+'/':''}survey-pricing-table${b?'-'+b:''}.jsx`);
const allowlist = new Set([helperPath, ...calculators,...tables]);
let helper;
function load(relative) {
  assert(allowlist.has(relative),'Source not allowlisted: '+relative);
  const source = fs.readFileSync(path.join(root,relative),'utf8');
  const ast=parser.parse(source,{sourceType:'module',plugins:['jsx']});
  const imports=ast.program.body.filter(n=>n.type==='ImportDeclaration').map(n=>n.source.value);
  for(const dep of imports) assert(dep==='react'||dep==='@/lib/survey-pricing'||(tables.includes(relative)&&(dep==='react-router-dom'||/^@\/components\/ui\/(balgores\/|exp\/|da\/|hh\/)?survey-guide(-balgores|-exp|-da|-hh)?$/.test(dep))), 'Forbidden import: '+dep);
  const code=babel.transformSync(source,{filename:relative,babelrc:false,configFile:false,plugins:[jsxPlugin,cjsPlugin]}).code;
  const module={exports:{}};
  const inertGuide=()=>React.createElement('aside',{'data-offline-stub':'survey-guide'});
  const requireAllowed=(dep)=>{
    if(dep==='react') return React;
    if(dep==='@/lib/survey-pricing') return helper;
    if(tables.includes(relative)&&dep==='react-router-dom') return {Link:({to,children,...props})=>React.createElement('a',{...props,href:to},children)};
    if(tables.includes(relative)&&dep.includes('survey-guide')) return {__esModule:true,default:inertGuide};
    throw new Error('Forbidden require: '+dep);
  };
  vm.runInNewContext(code,{module,exports:module.exports,require:requireAllowed},{timeout:3000,filename:relative});
  return module.exports;
}
helper=load(helperPath);
// Pure parser regression coverage. No browser handlers or React effects run here.
const inputCases = [
  ['',null],[' ',null],['\t\n',null],['£',null],['£ , ',null],['0',null],['000',null],['£0',null],
  ['-1',null],['-600000',null],['+600000',null],['1.5',null],['600000.00',null],['1e6',null],
  ['0x10',null],['Infinity',null],['NaN',null],['abc',null],['600k',null],['600000x',null],
  ['6/00000',null],['6_00000',null],['€600000',null],[null,null],[undefined,null],[true,null],
  [false,null],[NaN,null],[Infinity,null],[-Infinity,null],[{},null],[[],null],['9'.repeat(400),null],
  ['1',1],['000001',1],['600000',600000],['£600,000',600000],[' £ 600 000 ',600000],
  ['600\u00a0000',600000],['600\u202f000',600000],['£1,000,000',1000000],['1,500,000',1500000],
  ['2 000 000',2000000],['99,999,999',99999999],['100000000',100000000],['100000001',100000000],
  ['999999999999999999999',100000000],[600000,600000],[0,null],[-1,null]
];
for(const [raw,expected] of inputCases) check('parser:'+String(raw),()=>assert(helper.parsePropertyInput(raw)===expected,'Unexpected parsed value'));
// Input sequences exercise only the stateless parser, NOT calculator event/state transitions.
for(const sequence of [['600000','','abc','0','£1,500,000'],['£995,000','-5','600k','£ 795,000']])
  check('parser sequence:'+JSON.stringify(sequence),()=>{
    const actual=sequence.map(raw=>helper.parsePropertyInput(raw));
    const expected=sequence.length===5?[600000,null,null,null,1500000]:[995000,null,null,795000];
    assert(JSON.stringify(actual)===JSON.stringify(expected),'Invalid entry reused a prior parser value');
  });
const fixtures=JSON.parse(fs.readFileSync(path.join(__dirname,'parity_cases.json'),'utf8'));
for(const c of fixtures) check('parity:'+JSON.stringify([c.version,c.input]),()=>assert(JSON.stringify(helper.priceFor(c.input,c.version))===JSON.stringify(c.expected),'JS/Python mismatch'));
for(const value of [true,false,null,'600000',0,-1,100000001,NaN,Infinity,-Infinity,[],{}]) check('JS invalid:'+String(value),()=>{const result=helper.priceFor({value,beds:'1 to 3',listed:'N/A'});assert(result.quote&&result.price===null&&result.band===null,'Invalid value accepted');});
check('table data',()=>assert(JSON.stringify(helper.PRICING_ROWS.map(r=>[r.beds13,r.beds45]))===JSON.stringify([['£795','£995'],['£995','£1,195'],['£1,195','£1,395']]),'Wrong rows'));
function render(Component,props={}) {return renderToStaticMarkup(React.createElement(Component,props));}
function content(html,testid) {const match=html.match(new RegExp('data-testid="'+testid+'"[^>]*>([\\s\\S]*?)</(?:span|p)>'));return match?match[1].replace(/<[^>]*>/g,''):null;}
function nodes(node,type) {
  const found=[];
  function walk(value) {
    if(!value||typeof value!=='object') return;
    if(value.type===type) found.push(value);
    for(const [key,child] of Object.entries(value)) if(!['loc','start','end','comments','tokens'].includes(key)) {
      if(Array.isArray(child)) child.forEach(walk); else walk(child);
    }
  }
  walk(node); return found;
}
for(let i=0;i<brands.length;i++) {
  const brand=brands[i]||'gazeal';
  const Calc=load(calculators[i]).default, Table=load(tables[i]).default;
  const source=fs.readFileSync(path.join(root,calculators[i]),'utf8');
  const ast=parser.parse(source,{sourceType:'module',plugins:['jsx']});
  const text=node=>source.slice(node.start,node.end);
  const declarations=nodes(ast,'VariableDeclarator');
  const declaration=name=>declarations.find(n=>n.id.type==='Identifier'&&n.id.name===name);
  check('static null initialValue:'+brand,()=>assert(nodes(ast,'AssignmentPattern').some(n=>n.left.name==='initialValue'&&n.right.type==='NullLiteral'),'Default property value is fabricated'));
  check('static initial state:'+brand,()=>assert(declarations.some(n=>n.id.type==='ArrayPattern'&&n.id.elements[0].name==='value'&&text(n.init)==='useState(initialValue)'),'Value state not derived from nullable initial value'));
  check('static hasValue:'+brand,()=>assert(text(declaration('hasValue').init)==='touched && Number.isFinite(value) && value > 0','Incomplete validity gate'));
  check('static text invalidation:'+brand,()=>{
    const handler=declaration('onTextChange').init;
    assert(nodes(handler,'CallExpression').some(n=>text(n)==='setValue(parsePropertyInput(raw))'),'Parser result not saved (including null)');
    assert(nodes(handler,'ReturnStatement').length===0&&nodes(handler,'IfStatement').length===0,'Early return/branch could retain stale state');
    assert(text(handler).includes('const raw = e.target.value;')&&text(handler).includes('setInputText(raw);'),'Input text not passed through');
  });
  check('static blur gated:'+brand,()=>assert(text(declaration('onTextBlur').init).includes('if (hasValue) setInputText(formatMoney(value))'),'Blur formats invalid value'));
  check('static snapshot gated:'+brand,()=>{
    const effect=nodes(ast,'CallExpression').find(n=>n.callee.name==='useEffect');
    const callback=nodes(effect.arguments[0],'CallExpression').find(n=>n.callee.name==='onChange');
    const arg=callback.arguments[0];
    assert(arg.type==='ConditionalExpression'&&arg.test.name==='hasValue'&&arg.consequent.type==='ObjectExpression'&&arg.alternate.type==='NullLiteral','Invalid state does not emit null');
    assert(text(effect.arguments[0]).includes('!readOnly && typeof onChange === "function"'),'Locked calculator can emit updates');
    assert(effect.arguments[1].elements.some(n=>n.name==='hasValue'),'Validity change absent from effect dependencies');
  });
  check('static summary/covered gating:'+brand,()=>assert(nodes(ast,'ConditionalExpression').filter(n=>n.test.type==='UnaryExpression'&&n.test.operator==='!'&&n.test.argument.name==='hasValue').length===(brand==='hh'?2:1),'Summary or HH covered card missing gate'));
  check('static bedroom/listed no invented value:'+brand,()=>{
    for(const field of ['beds','listed']) {
      const segment=nodes(ast,'JSXOpeningElement').find(n=>n.name.name==='Segmented'&&n.attributes.some(a=>a.name?.name==='value'&&a.value.expression.name===field));
      const handler=segment.attributes.find(a=>a.name?.name==='onChange').value.expression;
      const names=nodes(handler,'CallExpression').map(n=>n.callee.name);
      assert(JSON.stringify(names)===JSON.stringify(['setTouched',field==='beds'?'setBeds':'setListed']),'Selection fabricates property value');
    }
  });
  check('static slider null clamped and endpoint ticks:'+brand,()=>{
    assert(source.includes('value={Math.max(SLIDER_MIN, Math.min(value ?? SLIDER_MIN, SLIDER_MAX))}'),'Null slider not clamped to minimum');
    const ticks=source.match(/<div className="mt-2 flex justify-between[\s\S]*?<\/div>/)?.[0]||'';
    assert((ticks.match(/<span>/g)||[]).length===2&&ticks.includes('formatMoney(SLIDER_MIN)')&&ticks.includes('formatMoney(SLIDER_MAX)'),'Intermediate/inaccurate ticks remain');
  });
  for(const version of ['legacy-v1','seller-marketing-v2']) {
    for(const initialValue of [undefined,null,'',0,-1,'abc','600k',NaN,Infinity,'600000'])
      for(const hideFee of (brand==='hh'?[false,true]:[false])) check('SSR unset:'+brand+':'+version+':'+String(initialValue)+':hide='+hideFee,()=>{
        const html=render(Calc,{initialValue,pricingVersion:version,initialBeds:'6+',initialListed:'Grade 1',hideFee});
        if(/type="range"[^>]*value="NaN"/.test(html)) renderObservations.push({brand,version,initialValue:String(initialValue),hideFee,issue:'Synthetic invalid initial prop produces NaN slider value; no fee rendered. Browser behavior NOT tested.'});
        assert(html.includes('data-testid="pricing-unset-label"'),'Invalid/unset value not shown as unset');
        assert(!/data-testid="pricing-(price|quote-label|covered-label)"/.test(html),'Invalid/unset value exposes fee, quote or covered state');
        if(initialValue==null||initialValue===0) assert(/type="range"[^>]*value="100000"/.test(html),'Null/zero thumb not at slider minimum');
        if(hideFee) assert(html.includes('data-testid="pricing-covered"')&&!/data-testid="pricing-(summary|vat-badge)"/.test(html),'HH fee-free unset state leaks fee UI');
      });
    check('SSR requireTouch:'+brand+':'+version,()=>assert(render(Calc,{initialValue:600000,requireTouch:true,pricingVersion:version}).includes('data-testid="pricing-unset-label"'),'Untouched estimate visible'));
  }
  check('SSR table:'+brand,()=>{
    const html=render(Table);
    for(const [tier,fees] of [['0',['£795','£995']],['1',['£995','£1,195']],['2',['£1,195','£1,395']]])
      for(const view of ['desktop','mobile']) for(let bi=0;bi<2;bi++) assert(content(html,`pricing-${view}-fee-${tier}-${bi?'beds45':'beds13'}`)===fees[bi],'Wrong table fee');
    assert(html.includes('£2,000,000 +')&&html.includes('6+ beds')&&html.includes('Grade 1')&&html.includes('£200'),'Missing notes');
    assert(!html.includes('beds6')&&!html.includes('£2,499,999'),'Old table column/band remains');
  });
  // Exercise all helper combinations in all actual calculator components, not app pages.
  for(const c of fixtures) check('SSR calculator:'+brand+':'+JSON.stringify([c.version,c.input]),()=>{
    const html=render(Calc,{initialValue:c.input.value,initialBeds:c.input.beds,initialListed:c.input.listed,pricingVersion:c.version});
    if(c.expected.quote) assert(html.includes('data-testid="pricing-quote-label"')&&!html.includes('data-testid="pricing-price"'),'Missing quote state');
    else assert(content(html,'pricing-price')===new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(c.expected.price),'Wrong fee render');
    const max=c.version==='legacy-v1'?'2500000':'2000000';assert(html.includes('max="'+max+'"'),'Wrong slider max');
  });
  for(const historical of [{price:1234,quote:false,band:'Original agreed band'},{price:null,quote:true,band:'Original quote band'}]) check('SSR locked:'+brand+':'+historical.quote,()=>{
    const html=render(Calc,{initialValue:600000,initialBeds:'1 to 3',readOnly:true,lockedSnapshot:historical});
    assert(html.includes('<fieldset disabled=""'),'Controls not disabled');
    if(historical.quote) assert(html.includes('pricing-quote-label'),'Locked quote lost');
    else assert(content(html,'pricing-price')==='£1,234','Locked historical price recalculated');
    assert(html.includes(historical.band),'Locked band lost');
  });
  check('static calculator onChange version:'+brand,()=>assert(fs.readFileSync(path.join(root,calculators[i]),'utf8').includes('pricing_version: pricingVersion'),'Missing snapshot version'));
  if(brand==='hh') for(const c of fixtures) check('SSR HH hideFee:'+JSON.stringify([c.version,c.input]),()=>{
    const html=render(Calc,{initialValue:c.input.value,initialBeds:c.input.beds,initialListed:c.input.listed,pricingVersion:c.version,hideFee:true});
    assert(!/data-testid="pricing-(price|quote-label|vat-badge|summary)"/.test(html),'Fee/quote/VAT leaked');
    assert(html.includes('Covered by')&&html.includes('Harrisons Homes'),'Missing covered state');
  });
}
const changed=[helperPath,...calculators,...tables,...brands.map(b=>`frontend/src/pages/${b?b+'/':''}agreement${b?'-'+b:''}.jsx`),'frontend/src/App.js'];
for(const relative of changed) check('JSX syntax:'+relative,()=>parser.parse(fs.readFileSync(path.join(root,relative),'utf8'),{sourceType:'module',plugins:['jsx']}));
const summary={total:results.length,passed:results.filter(r=>r.passed).length,failures:results.filter(r=>!r.passed),render_observations:renderObservations,harness_stubs:'MOCKED inert Link/SurveyGuide only; real calculator/table/helper and ReactDOMServer. No product APIs mocked.'};
fs.writeFileSync(path.join(__dirname,'frontend_results.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
process.exitCode=summary.failures.length?1:0;