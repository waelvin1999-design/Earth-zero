"""Test poses for the game_engine skeleton (world-space aims; character faces -Y, +X = character left)."""
import math, bpy
from mathutils import Vector, Matrix

def _upd(): bpy.context.view_layer.update()
def reset(arm):
    for pb in arm.pose.bones: pb.matrix_basis = Matrix.Identity(4)
    _upd()
def rot(arm, b, axis, deg):
    pb = arm.pose.bones[b]; h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis).normalized()) @ Matrix.Translation(-h) @ pb.matrix
    _upd()
def aim(arm, b, d, twist=0.0):
    pb = arm.pose.bones[b]; cur = (pb.tail - pb.head).normalized(); d = Vector(d).normalized()
    q = cur.rotation_difference(d); h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    _upd()
    if twist: rot(arm, b, d, twist)
def fist(arm, s, amt=1.0):
    pb = arm.pose.bones
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i, a in ((1, 80), (2, 95), (3, 65)):
            across = (pb['index_01_' + s].head - pb['pinky_01_' + s].head).normalized()
            b = '%s_0%d_%s' % (f, i, s); tipb = '%s_03_%s' % (f, s)
            tgt = pb['thumb_01_' + s].head.copy()
            rot(arm, b, across, a * amt); d1 = (pb[tipb].tail - tgt).length
            rot(arm, b, across, -2 * a * amt); d2 = (pb[tipb].tail - tgt).length
            if d1 < d2: rot(arm, b, across, 2 * a * amt)
    # thumb wraps over index/middle
    tgt = (pb['index_02_' + s].head + pb['middle_02_' + s].head) / 2
    aim(arm, 'thumb_02_' + s, tgt - pb['thumb_02_' + s].head)
    aim(arm, 'thumb_03_' + s, tgt - pb['thumb_03_' + s].head + (pb['middle_02_' + s].head - pb['index_02_' + s].head))

def guard_arm(arm, s, high=True):
    sx = 1 if s == 'l' else -1
    aim(arm, 'upperarm_' + s, (sx * 0.22, -0.55, -0.8))
    aim(arm, 'lowerarm_' + s, (-sx * 0.22, -0.38, 0.9 if high else 0.6))
    aim(arm, 'hand_' + s, (-sx * 0.25, -0.35, 0.9))
    fist(arm, s)

def stance(arm):  # orthodox fighting stance
    reset(arm)
    rot(arm, 'pelvis', (0, 0, 1), 20)
    aim(arm, 'thigh_l', (0.1, -0.32, -0.94)); aim(arm, 'calf_l', (0.05, 0.05, -1)); aim(arm, 'foot_l', (0.15, -0.95, -0.25))
    aim(arm, 'thigh_r', (-0.18, 0.22, -0.96)); aim(arm, 'calf_r', (-0.08, 0.3, -0.95)); aim(arm, 'foot_r', (-0.3, -0.92, -0.3))
    rot(arm, 'spine_01', (1, 0, 0), 6); rot(arm, 'spine_03', (0, 0, 1), -12)
    guard_arm(arm, 'l'); guard_arm(arm, 'r')
    rot(arm, 'neck_01', (1, 0, 0), -8); rot(arm, 'head', (0, 0, 1), -10)

def guard(arm):
    reset(arm)
    aim(arm, 'thigh_l', (0.08, -0.15, -0.98)); aim(arm, 'calf_l', (0.06, 0.1, -0.99))
    aim(arm, 'thigh_r', (-0.08, -0.05, -0.99)); aim(arm, 'calf_r', (-0.06, 0.12, -0.99))
    rot(arm, 'spine_02', (1, 0, 0), 8)
    guard_arm(arm, 'l'); guard_arm(arm, 'r'); rot(arm, 'head', (1, 0, 0), -10)

def jab(arm):
    stance(arm)
    rot(arm, 'spine_03', (0, 0, 1), -10)
    aim(arm, 'clavicle_l', (0.85, -0.5, 0.05))
    aim(arm, 'upperarm_l', (-0.12, -1, 0.06)); aim(arm, 'lowerarm_l', (-0.12, -1, 0.06)); aim(arm, 'hand_l', (-0.1, -1, 0.04))
    rot(arm, 'lowerarm_l', (-0.12, -1, 0.06), -80)

def high_kick(arm):  # right roundhouse to the head
    reset(arm)
    rot(arm, 'Root', (0, 1, 0), -28)
    aim(arm, 'thigh_l', (0.32, -0.05, -0.95)); aim(arm, 'calf_l', (0.3, 0.05, -0.95)); aim(arm, 'foot_l', (0.2, -0.9, -0.3))
    aim(arm, 'thigh_r', (-0.82, -0.3, 0.48)); aim(arm, 'calf_r', (-0.8, -0.2, 0.56)); aim(arm, 'foot_r', (-0.6, -0.1, 0.8))
    rot(arm, 'spine_02', (0, 1, 0), 12)
    guard_arm(arm, 'l')
    aim(arm, 'upperarm_r', (0.2, 0.5, -0.84)); aim(arm, 'lowerarm_r', (0.1, 0.65, -0.75)); fist(arm, 'r')
    rot(arm, 'head', (0, 1, 0), 20)

def sprawl(arm):
    reset(arm)
    rot(arm, 'Root', (1, 0, 0), 78)
    for s, sx in (('l', 1), ('r', -1)):
        aim(arm, 'thigh_' + s, (sx * 0.3, 0.94, -0.16)); aim(arm, 'calf_' + s, (sx * 0.3, 0.95, -0.06))
        aim(arm, 'foot_' + s, (sx * 0.1, 0.35, -0.93))
        aim(arm, 'upperarm_' + s, (sx * 0.45, -0.15, -0.88)); aim(arm, 'lowerarm_' + s, (sx * 0.1, -0.55, -0.83))
        aim(arm, 'hand_' + s, (sx * 0.1, -0.9, -0.3))
    rot(arm, 'neck_01', (1, 0, 0), -35); rot(arm, 'head', (1, 0, 0), -25)

POSES = {'stance': stance, 'jab': jab, 'kick': high_kick, 'sprawl': sprawl, 'guard': guard}
