export class MinHeap {
    entries = [];
    push(entry) {
        let index = this.entries.length;
        this.entries.push(entry);
        while(index > 0){
            const parent = index - 1 >> 1;
            if (this.entries[parent].priority <= entry.priority) break;
            this.entries[index] = this.entries[parent];
            index = parent;
        }
        this.entries[index] = entry;
    }
    pop() {
        const first = this.entries[0];
        const last = this.entries.pop();
        if (!last || this.entries.length === 0) return first;
        let index = 0;
        while(index * 2 + 1 < this.entries.length){
            let child = index * 2 + 1;
            const right = child + 1;
            if (right < this.entries.length && this.entries[right].priority < this.entries[child].priority) child = right;
            if (this.entries[child].priority >= last.priority) break;
            this.entries[index] = this.entries[child];
            index = child;
        }
        this.entries[index] = last;
        return first;
    }
}
