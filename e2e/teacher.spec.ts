import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('authored teacher supports phases, glossary, notes, bookmarks and all visual contracts',async({page})=>{
  await page.goto('/en/demo/teacher');
  await expect(page.getByRole('heading',{level:1})).toHaveText('Photosynthesis');
  await page.getByRole('button',{name:'Explain',exact:true}).click();
  await expect(page.locator('.teacher-explanation')).toContainText('Green plants make sugar');
  await page.getByRole('button',{name:'Visualise',exact:true}).click();
  await expect(page.locator('.structured-visual')).toBeVisible();
  await page.getByRole('button',{name:'Bookmark',exact:true}).click();
  await expect(page.getByRole('navigation',{name:'Saved lesson moments'})).toContainText('Concept 1');
  await page.getByLabel('A note for this concept',{exact:true}).fill('A fictional preview note.');
  await page.getByRole('button',{name:'Save note',exact:true}).click();
  await expect(page.locator('.personal-notes')).toContainText('A fictional preview note.');
  await page.getByText('Explore the eleven visual renderers',{exact:true}).click();
  for(const type of ['diagram','flowchart','mindmap','table','math','timeline','graph','code','map','illustration','widget']){
    await page.locator('.visual-gallery').getByRole('button',{name:type,exact:true}).click();
    await expect(page.locator('.visual-gallery .structured-visual')).toBeVisible();
  }
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});

test('understanding checks offer a different authored analogy without a model call',async({page})=>{
  const calls:string[]=[];page.on('request',request=>{if(request.url().includes('/api/lessons'))calls.push(request.url());});
  await page.goto('/en/demo/teacher');
  await page.getByRole('button',{name:'Check',exact:true}).click();
  await page.getByRole('button',{name:'Explain again',exact:true}).click();
  await expect(page.locator('.teacher-feedback')).toContainText('tiny kitchen');
  expect(calls).toEqual([]);
});
