"""Takes a real head and hand from Blender's Human Base Meshes (Blender Studio, CC0) for sculpt.py: battle3d/human.npz.
Run: blender --background --disable-autoexec human_base_meshes_bundle.blend --python battle3d/human.py
(https://download.blender.org/demo/asset-bundles/human-base-meshes/)"""
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

rng = np.random.default_rng(3)
RAYS = rng.normal(size=(40, 3))
RAYS /= np.linalg.norm(RAYS, axis=1)[:, None]


def take(name, level):
    o = bpy.data.objects[name]
    for m in o.modifiers:
        if m.type == "MULTIRES":
            m.levels = min(level, m.total_levels)
    o.hide_viewport = False
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    me.calc_loop_triangles()
    V = np.array([(o.matrix_world @ v.co)[:] for v in me.vertices])
    F = np.array([t.vertices[:] for t in me.loop_triangles])
    n = np.array([v.normal[:] for v in me.vertices])
    tree = BVHTree.FromPolygons(V.tolist(), F.tolist())
    ao = np.empty(len(V))
    for i, (p, q) in enumerate(zip(V, n)):
        r = np.where((RAYS @ q)[:, None] < 0, -RAYS, RAYS)
        w = r @ q
        hit = np.array([tree.ray_cast(Vector(p + q * 0.0008), Vector(d), 0.05)[0] is not None for d in r])
        ao[i] = 1 - (w * hit).sum() / w.sum()
    return V, F, ao


bpy.context.view_layer.update()
out = {}
V, F, ao = take("GEO-head_sculpting_realistic", 1)
out.update(head=V.astype("f4"), head_f=F.astype("i4"), head_ao=ao.astype("f4"))
V, F, ao = take("Hand  - Realistic", 1)
out.update(hand=V.astype("f4"), hand_f=F.astype("i4"), hand_ao=ao.astype("f4"))
np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), "human.npz"), **out)
print("SAVED", {k: v.shape for k, v in out.items()})
