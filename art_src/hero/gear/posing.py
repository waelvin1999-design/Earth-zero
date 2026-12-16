# Simple fight poses for lookdev (armature space directions, Blender Z-up, -Y = facing forward).
import math
import lib_render as LR
from mathutils import Vector


def guard(arm):
    for s, sg in (('l', 1), ('r', -1)):
        LR.aim(arm, f'upperarm_{s}', (0.25 * sg, -0.35, -0.9))
        LR.aim(arm, f'lowerarm_{s}', (-0.35 * sg, -0.55, 0.75))
        LR.aim(arm, f'hand_{s}', (-0.2 * sg, -0.5, 0.85))
        LR.fist(arm, s, 1.0)


def apply(arm, pose):
    LR.reset_pose(arm)
    if pose in ('gloves', 'hands'):
        guard(arm); return
    if pose == 'stance':
        guard(arm)
        LR.rot(arm, 'pelvis', (0, 0, 1), 25)
        LR.aim(arm, 'thigh_l', (0.12, -0.3, -0.95)); LR.aim(arm, 'calf_l', (0.08, -0.05, -1))
        LR.aim(arm, 'thigh_r', (-0.15, 0.3, -0.95)); LR.aim(arm, 'calf_r', (-0.1, 0.25, -1))
        LR.aim(arm, 'foot_l', (0.1, -1, -0.3)); LR.aim(arm, 'foot_r', (-0.4, -1, -0.3))
        return
    if pose == 'kick':  # right high roundhouse
        guard(arm)
        LR.rot(arm, 'pelvis', (0, 0, 1), 60)
        LR.rot(arm, 'pelvis', (0, 1, 0), -25)
        LR.aim(arm, 'thigh_r', (-0.95, -0.35, 0.45)); LR.aim(arm, 'calf_r', (-0.9, -0.2, 0.55))
        LR.aim(arm, 'foot_r', (-0.6, -0.1, 0.8))
        LR.aim(arm, 'thigh_l', (0.1, 0.05, -1)); LR.aim(arm, 'calf_l', (0.05, 0.1, -1))
        LR.aim(arm, 'upperarm_r', (-0.3, 0.6, -0.75)); LR.aim(arm, 'lowerarm_r', (-0.4, 0.5, -0.6))
        LR.rot(arm, 'spine_03', (0, 1, 0), 15)
