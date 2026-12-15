import numpy as np
OBJ='/tmp/claude-0/s/820015355886/scratchpad/mpfb2/src/mpfb/data/3dobjs/base.obj'
def load(path=OBJ):
    V=[];VT=[];groups={};cur=None
    for line in open(path):
        if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '): VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '): cur=line.split()[1]; groups.setdefault(cur,[])
        elif line.startswith('f '):
            p=[t.split('/') for t in line.split()[1:]]
            groups[cur].append(([int(a[0])-1 for a in p],[int(a[1])-1 for a in p]))
    return np.array(V),np.array(VT),groups
