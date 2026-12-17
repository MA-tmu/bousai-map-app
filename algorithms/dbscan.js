// algorithms/dbscan.js
// 基于经纬度坐标的 DBSCAN 聚类算法
// points: [{ lat, lon, feature }]，所有设施点的数组
// eps_m: 邻域搜索半径，单位为米
// minPts: 判断核心点所需的最少邻域点数（包含自身）
//
// 算法概要：
// 遍历所有未访问的点，搜索其 eps_m 范围内的邻近点。
// 如果邻域点数达到 minPts，则将该点判定为核心点并创建新簇。
// 随后通过广度优先搜索（BFS），不断扩展当前簇，直到没有新的点可以加入。
//
// 修复点：
// 将「未访问（UNVISITED）」与「噪声（NOISE）」分开标记，
// 避免因状态混淆而导致聚类结果异常。

const { haversineMeters } = require("./geo");

const UNVISITED = -1; // 还没处理过
const NOISE = -2;     // 处理过但密度不足

function rangeQuery(points, i, eps_m) {
  const out = [];
  const pi = points[i];

  for (let j = 0; j < points.length; j++) {
    const pj = points[j];
    const d = haversineMeters(pi.lat, pi.lon, pj.lat, pj.lon);
    if (d <= eps_m) out.push(j);
  }
  return out; // 注意：包含自己 i
}

function dbscan(points, eps_m, minPts) {
  const eps = Number(eps_m);
  const minP = Number(minPts);

  if (!Number.isFinite(eps) || eps <= 0) throw new Error("invalid eps_m");
  if (!Number.isFinite(minP) || minP < 1) throw new Error("invalid minPts");

  const n = points.length;

  // labels:
  //  UNVISITED(-1) 还没处理
  //  NOISE(-2)     处理过但不属于任何簇
  //  >=0           cluster id
  const labels = new Array(n).fill(UNVISITED);

  let clusterId = 0;

  for (let i = 0; i < n; i++) {
    // 只从“未访问点”尝试开新簇
    if (labels[i] !== UNVISITED) continue;

    const neighbors = rangeQuery(points, i, eps);

    if (neighbors.length < minP) {
      // 密度不足：标噪声（但以后仍可能被别的簇吸收）
      labels[i] = NOISE;
      continue;
    }

    // ✅ 开新簇
    const cid = clusterId;
    clusterId++;

    // 先把核心点放入簇
    labels[i] = cid;

    // BFS/Queue 扩展
    const queue = neighbors.slice();
    let qi = 0;

    while (qi < queue.length) {
      const j = queue[qi++];

      // 如果 j 之前被标成噪声，DBSCAN 允许它被吸收到簇里
      if (labels[j] === NOISE) {
        labels[j] = cid;
      }

      // 如果 j 还没访问过，才做邻域查询与扩展
      if (labels[j] === UNVISITED) {
        labels[j] = cid;

        const neighbors2 = rangeQuery(points, j, eps);
        if (neighbors2.length >= minP) {
          // 把 neighbors2 合并进 queue（去重）
          for (const t of neighbors2) {
            if (!queue.includes(t)) queue.push(t);
          }
        }
      }
      // 如果 labels[j] 已经是某个簇(>=0)，就不用动它
    }
  }

  return { labels, clusterCount: clusterId };
}

module.exports = { dbscan };
