// Exercise the actual studio controls with a deterministic pairwise matrix.
import assert from 'node:assert/strict';
import {expect} from '@playwright/test';

const axes = [
  ['signature','light','hybrid','midnight','pit','hours'],
  ['light','dark'],
  ['Soft','Balanced','Bold'],
  ['Titanium','Liquid glass','Atmospheric','Matte'],
  ['compact','comfortable'],
  ['light','carbon'],
];

function pairs(row) {
  const result=[];
  for(let a=0;a<row.length;a++) for(let b=a+1;b<row.length;b++)
    result.push(`${a}:${row[a]}|${b}:${row[b]}`);
  return result;
}

function matrix() {
  let rows=[[]];
  for(const axis of axes) rows=rows.flatMap(row=>axis.map((_,i)=>[...row,i]));
  const pending=new Set(rows.flatMap(pairs));
  const selected=[];
  while(pending.size) {
    let best=null,score=0;
    for(const row of rows) {
      const n=pairs(row).filter(pair=>pending.has(pair)).length;
      if(n>score){best=row;score=n;}
    }
    assert.ok(best);
    selected.push(best);
    for(const pair of pairs(best)) pending.delete(pair);
  }
  assert.equal(new Set(selected.flatMap(pairs)).size,new Set(rows.flatMap(pairs)).size);
  return selected;
}

export async function checkAppearanceMatrix(page,studio) {
  const rows=matrix();
  const choice=studio.locator('.studio-choice');
  assert.equal(await choice.count(),4);
  const body=page.locator('body');
  async function select(button) {
    if(await button.getAttribute('aria-pressed')!=='true') await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
  }
  for(const row of rows) {
    const [preset,theme,contrast,material,density,rail]=row;
    await select(studio.locator('.preset-tile').nth(preset));
    await select(choice.nth(0).getByRole('button').nth(theme));
    await select(choice.nth(1).getByRole('button').nth(contrast));
    await select(studio.locator('.material-tile').nth(material));
    await select(choice.nth(2).getByRole('button').nth(density));
    await select(choice.nth(3).getByRole('button').nth(rail));
    await expect(body).toHaveAttribute('data-preset',axes[0][preset]);
    await expect(page.locator('html')).toHaveAttribute('data-theme',axes[1][theme]);
    await expect(body).toHaveAttribute('data-contrast',axes[2][contrast]);
    await expect(body).toHaveAttribute('data-material',axes[3][material]);
    await expect(body).toHaveAttribute('data-density',axes[4][density]);
    await expect(body).toHaveAttribute('data-rail',axes[5][rail]);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),axes[1][theme]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  for(const input of await studio.locator('input[type=range]').all()) {
    const min=await input.getAttribute('min'),max=await input.getAttribute('max');
    await input.fill(min);
    await expect(input).toHaveValue(min);
    await input.fill(max);
    await expect(input).toHaveValue(max);
  }
  const accent=studio.locator('input[type=color]').first();
  await accent.fill('#123456');
  await expect(body).toHaveAttribute('data-custom-accent','');
  await studio.getByRole('button',{name:/^(Reset colors|إعادة ضبط الألوان)$/}).click();
  await expect(body).not.toHaveAttribute('data-custom-accent','');
  return rows.length;
}
