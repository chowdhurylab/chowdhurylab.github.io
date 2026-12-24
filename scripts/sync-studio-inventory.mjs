import fs from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const suites = {
  pixf: 'https://agrivax.studio/pixf-tools',
  structf: 'https://agrivax.studio/structf-tools'
};

export async function collectStudioInventory(browser) {
  const inventory = {};
  for (const [suite, url] of Object.entries(suites)) {
    const page = await browser.newPage();
    try {
      const response = await page.goto(url, {waitUntil:'domcontentloaded', timeout:45000});
      if (!response || !response.ok()) throw new Error('Cannot load '+url);
      const cards = page.getByRole('button', {name:'Open Tool', exact:true});
      await cards.first().waitFor({state:'visible', timeout:30000});
      let previous = -1, stable = 0;
      for (let i=0; i<24 && stable<3; i++) {
        const count = await cards.count();
        stable = count > 0 && count === previous ? stable+1 : 0;
        previous = count;
        if (stable<3) await new Promise(resolve=>setTimeout(resolve,750));
      }
      if (stable<3 || previous<1) throw new Error('No stable tool inventory: '+url);
      inventory[suite] = {url,count:previous};
    } finally {
      await page.close();
    }
  }
  return inventory;
}

export function nextSnapshot(previous, inventory, date = new Date().toISOString().slice(0,10)) {
  for (const [key,url] of Object.entries(suites)) {
    if (inventory[key]?.url !== url || !Number.isSafeInteger(inventory[key].count) || inventory[key].count<1)
      throw new Error('Invalid or incomplete inventory: '+key);
  }
  if (Object.keys(suites).every(key=>previous?.[key]?.url===inventory[key].url && previous[key].count===inventory[key].count))
    return previous;
  return {...inventory,verifiedOn:date};
}

async function main() {
  const {chromium} = await import('playwright');
  const browser = await chromium.launch({headless:true});
  const file = fileURLToPath(new URL('../assets/data/studio-inventory.json',import.meta.url));
  try {
    const inventory = await collectStudioInventory(browser);
    const previous = JSON.parse(await fs.readFile(file,'utf8'));
    const snapshot = nextSnapshot(previous,inventory);
    if (snapshot!==previous) {
      await fs.writeFile(file+'.tmp',JSON.stringify(snapshot,null,2)+'\n');
      await fs.rename(file+'.tmp',file);
    }
    console.log('PixF:',inventory.pixf.count,'StructF:',inventory.structf.count,'Total:',inventory.pixf.count+inventory.structf.count);
  } finally {
    await browser.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{console.error(error);process.exitCode=1;});
}
