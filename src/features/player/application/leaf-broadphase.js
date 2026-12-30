import {ObjectCollisionMatrix, SAPBroadphase} from 'cannon-es';

// Only group 2 (leaves) can touch the building slabs or the player.
// Index the next leaf in SAP order so we skip static/static comparisons
// without changing the order in which Cannon receives candidate pairs.
export class LeafBroadphase extends SAPBroadphase {
  collisionPairs(world, first, second) {
    const bodies=this.axisList,n=bodies.length;
    if(this.dirty){
      this.sortList();
      this.dirty=false;
    }
    if(!this.nextLeaf || this.nextLeaf.length<=n)this.nextLeaf=new Uint32Array(n+35);
    const next=this.nextLeaf;
    next[n]=n;
    for(let i=n-1;i>=0;--i)next[i]=bodies[i].collisionFilterGroup===2?i:next[i+1];
    for(let i=0;i<n;i++){
      const a=bodies[i],leaf=a.collisionFilterGroup===2;
      for(let j=leaf?i+1:next[i+1];j<n;j=leaf?j+1:next[j+1]){
        const b=bodies[j];
        if(!this.needBroadphaseCollision(a,b))continue;
        if(!SAPBroadphase.checkBounds(a,b,this.axisIndex))break;
        this.intersectionTest(a,b,first,second);
      }
    }
  }
}


// Use Cannon's sparse, body-id keyed history. The many static slabs
// cannot collide with one another and leaves are removed and reinserted.
export function configureLeafContacts(world) {
  world.broadphase = new LeafBroadphase(world);
  world.broadphase.axisIndex = 0;
  world.collisionMatrix = new ObjectCollisionMatrix();
  world.collisionMatrixPrevious = new ObjectCollisionMatrix();
}
