import sys,os; os.chdir('/tmp/claude-0/s/820015355886/scratchpad/up'); sys.argv=['big.py','onnx/gen/model.onnx','xg']
import importlib.util; sp=importlib.util.spec_from_file_location('big','big.py'); big=importlib.util.module_from_spec(sp); sp.loader.exec_module(big)
from PIL import Image
f=[x for x in os.listdir(big.U) if x.startswith('1835aceb')][0]; im=Image.open(big.U+f).convert('RGB'); g=big.up(im); g.resize((2688,1512),Image.LANCZOS).save('../look/art/belts.png'); g.crop((0,1300,5376,2300)).save('../look/art/belts4.png'); print('belts',g.size)
