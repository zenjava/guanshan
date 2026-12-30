function checkLimit(limit) {
  if (!Number.isInteger(limit) || limit < 1) throw RangeError('并发数必须为正整数');
}

// Bounded admission for work delivered asynchronously by independent packs.
export function createWorkQueue(limit, run) {
  checkLimit(limit);
  const queue = [];
  let active = 0;
  function pump() {
    while (queue.length && active < limit) {
      const job = queue.shift();
      active++;
      execute(job);
    }
  }
  async function execute({input, resolve, reject}) {
    try { resolve(await run(input)) }
    catch (error) { reject(error) }
    finally { active--; pump() }
  }
  return (input, resolve, reject) => {
    queue.push({input, resolve, reject});
    pump();
  };
}

export async function eachLimit(rows,limit,run){
  checkLimit(limit);
  let index=0,aborted=false;
  async function take(){
    while(!aborted&&index<rows.length){
      const row=rows[index++];
      try{await run(row)}catch(error){aborted=true;throw error}
    }
  }
  await Promise.all(Array.from({length:Math.min(rows.length,limit)},take));
}
