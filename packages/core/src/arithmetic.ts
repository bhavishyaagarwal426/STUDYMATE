// Small arithmetic verifier. It never evaluates JavaScript, calls functions,
// reads variables, or accepts assignments. General algebra is not claimed verified.
export function arithmetic(expression:string):number{
  if(expression.length>200||!/^[\d.\s()+*/^\-]+$/.test(expression))throw new Error('Unsupported calculation');
  const tokens=expression.match(/\d+(?:\.\d+)?|\.\d+|[()+*/^\-]/g)||[];
  if(!tokens.length||tokens.length>64||tokens.join('')!==expression.replace(/\s/g,''))throw new Error('Invalid calculation');
  let cursor=0;
  const bounded=(value:number)=>{if(!Number.isFinite(value)||Math.abs(value)>1e12)throw new Error('Calculation outside limits');return value;};
  function primary():number{
    const token=tokens[cursor++];
    if(token==='('){const value=add();if(tokens[cursor++]!==')')throw new Error('Unbalanced calculation');return value;}
    if(token===undefined||!/^\d|^\./.test(token))throw new Error('Expected a number');
    return bounded(Number(token));
  }
  function power():number{const value=primary();if(tokens[cursor]==='^'){cursor++;const exponent=unary();if(Math.abs(exponent)>12)throw new Error('Exponent outside limits');return bounded(value**exponent);}return value;}
  function unary():number{if(tokens[cursor]==='-'){cursor++;return -unary();}return power();}
  function multiply():number{let value=unary();while(tokens[cursor]==='*'||tokens[cursor]==='/'){const op=tokens[cursor++],right=unary();if(op==='/'&&right===0)throw new Error('Division by zero');value=bounded(op==='*'?value*right:value/right);}return value;}
  function add():number{let value=multiply();while(tokens[cursor]==='+'||tokens[cursor]==='-'){const op=tokens[cursor++],right=multiply();value=bounded(op==='+'?value+right:value-right);}return value;}
  const result=add();if(cursor!==tokens.length)throw new Error('Unexpected calculation token');return bounded(result);
}
export function verifyCalculation(value:{expression:string;expected:number}|null){
  if(!value)return;
  const actual=arithmetic(value.expression);
  if(Math.abs(actual-value.expected)>1e-8*Math.max(1,Math.abs(value.expected)))throw new Error('Numerical example failed arithmetic verification');
}
