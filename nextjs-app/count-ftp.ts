import * as ftp from 'basic-ftp';
import { Writable } from 'stream';

async function countFtpRecords(config: { host: string; user: string; pass: string; folder: string; name: string }) {
  const client = new ftp.Client();
  client.ftp.verbose = false;
  
  try {
    await client.access({
      host: config.host,
      user: config.user,
      password: config.pass,
      secure: false
    });
    
    await client.cd(config.folder);
    const files = await client.list();
    const csvFiles = files.filter(f => f.name.endsWith('.csv') || f.name.endsWith('.txt'));
    
    let totalRecords = 0;
    for (const file of csvFiles) {
      const chunks: Buffer[] = [];
      const writable = new Writable({
        write(chunk, encoding, callback) {
          chunks.push(chunk);
          callback();
        }
      });
      
      await client.downloadTo(writable, file.name);
      const content = Buffer.concat(chunks).toString('utf-8');
      const lines = content.split('\n').filter(l => l.trim()).length - 1;
      totalRecords += Math.max(0, lines);
      console.log(`  ${file.name}: ${lines} records`);
    }
    
    console.log(`${config.name} TOTAL: ${totalRecords}`);
    return totalRecords;
  } catch (e: any) {
    console.error(`Error for ${config.name}:`, e.message);
    return 0;
  } finally {
    client.close();
  }
}

async function main() {
  const configs = [
    { host: 'dealer-ftp.searchshop.com', user: 'homenetauto', pass: '9gasdnlnAghjHs', folder: '/feeds', name: 'homenetauto' },
    { host: 'dealer-ftp.searchshop.com', user: 'dealerspike', pass: 'Hb7SfXwiQkcL', folder: '/feeds', name: 'dealerspike' }
  ];
  
  for (const config of configs) {
    console.log(`\n--- ${config.name} ---`);
    await countFtpRecords(config);
  }
}

main();
