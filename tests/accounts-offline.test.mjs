import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {aboutSchema,educationSchema,languageSchema,referralSchema,studySchema,signupSchema,teachingPreview,emptyProfile} from '../packages/core/src/account.ts';

test('adult signup normalizes email and requires explicit terms and a long password',()=>{
  const input={email:'  LEARNER@example.com ',password:'a long passphrase',age:18,terms:true};
  assert.equal(signupSchema.parse(input).email,'learner@example.com');
  assert.equal(signupSchema.safeParse({...input,password:'short'}).success,false);
  assert.equal(signupSchema.safeParse({...input,terms:false}).success,false);
});
test('all supported minor ages require a different guardian email',()=>{
  for(const age of [5,12,13,17]){
    const input={email:'learner@example.com',password:'a long passphrase',age,terms:true};
    assert.equal(signupSchema.safeParse(input).success,false);
    assert.equal(signupSchema.safeParse({...input,guardianEmail:input.email}).success,false);
    assert.equal(signupSchema.safeParse({...input,guardianEmail:'parent@example.com'}).success,true);
  }
});
test('invalid age, unknown fields, empty names, and oversized values are rejected',()=>{
  for(const age of [0,4,121,17.5]) assert.equal(signupSchema.safeParse({email:'a@example.com',password:'a long passphrase',age,terms:true}).success,false);
  assert.equal(aboutSchema.safeParse({name:'   '}).success,false);
  assert.equal(aboutSchema.safeParse({name:'Asha',role:'admin'}).success,false);
  assert.equal(educationSchema.safeParse({institution:'x'.repeat(161)}).success,false);
});
test('optional steps have valid defaults and locale/goal limits remain enforced',()=>{
  for(const schema of [educationSchema,languageSchema,referralSchema,studySchema])assert.equal(schema.safeParse({}).success,true);
  assert.equal(languageSchema.safeParse({teachingLanguage:'unknown'}).success,false);
  assert.equal(studySchema.safeParse({dailyGoal:999}).success,false);
});
test('profile changes alter the shared teacher contract',()=>{
  const profile={...emptyProfile,about:{...emptyProfile.about,name:'Asha',nickname:'Ash'},education:{...emptyProfile.education,rating:'advanced',course:'BSc'},language:{interfaceLanguage:'en',teachingLanguage:'hi',mixedMode:true},study:{...emptyProfile.study,speed:'slow',style:'visual'}};
  assert.deepEqual(teachingPreview(profile),{name:'Ash',level:'advanced',education:'school',course:'BSc',language:'hi',mixedMode:true,style:'visual',personality:'calm',speed:'slow'});
});
test('all account UI static message keys exist in the English catalogue',()=>{
  const base=JSON.parse(readFileSync(new URL('../apps/web/messages/en.json',import.meta.url),'utf8'));
  const directory=new URL('../apps/web/src/components/',import.meta.url);
  for(const filename of readdirSync(directory).filter(name=>name.endsWith('.tsx'))){
    const source=readFileSync(new URL(filename,directory),'utf8');
    for(const match of source.matchAll(/\bt(?:\.rich)?\('([^']+)'/g))assert.ok(match[1] in base,`${filename}: ${match[1]}`);
  }
});
