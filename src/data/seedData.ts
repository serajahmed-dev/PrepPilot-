import type { InterviewQuestion, InterviewSessionRecord, RoleTrack } from '../types/interview';

export const ROLE_TRACKS: Array<{
  id: RoleTrack;
  shortLabel: string;
  focus: string;
}> = [
  {
    id: 'Algorithms & Data Structures',
    shortLabel: 'Algorithms',
    focus: 'Graphs, dynamic programming, sliding windows, trees',
  },
  {
    id: 'Frontend Engineering',
    shortLabel: 'Frontend',
    focus: 'State concurrency, async queues, DOM performance, React hooks',
  },
  {
    id: 'Backend Systems',
    shortLabel: 'Backend',
    focus: 'Rate limiting, caches, indexing, distributed locking',
  },
  {
    id: 'Full-Stack Engineering',
    shortLabel: 'Full-Stack',
    focus: 'API pagination, optimistic updates, schema validation',
  },
  {
    id: 'System Design',
    shortLabel: 'System Design',
    focus: 'Feed fan-out, real-time messaging, sharding, observability',
  },
  {
    id: 'Cloud & DevOps',
    shortLabel: 'Cloud & DevOps',
    focus: 'Circuit breakers, deployment rollbacks, container health checks',
  },
];

export const CURATED_QUESTIONS: InterviewQuestion[] = [
  {
    id: 'q-lru-cache',
    title: 'Design an O(1) LRU Cache',
    role: 'Backend Systems',
    category: 'Data Structures & Caching',
    difficulty: 'Medium',
    mode: 'Live Coding',
    estimatedMinutes: 30,
    prompt:
      'Design and implement a Least Recently Used (LRU) cache with fixed positive capacity. Support `get(key)` returning the cached value (or `-1` if absent) and `put(key, value)` inserting or updating the entry. When inserting exceeds capacity, evict the least recently used key before inserting the new pair. Both operations must execute in O(1) average time complexity.',
    constraints: [
      '1 <= capacity <= 3,000',
      '0 <= key <= 10^4 and 0 <= value <= 10^5',
      'Up to 2 * 10^5 total calls to get and put',
      'O(1) time complexity required for both get and put',
    ],
    examples: [
      {
        input: 'capacity = 2; put(1, 10), put(2, 20), get(1), put(3, 30), get(2)',
        output: '10, -1',
        explanation: 'Accessing key 1 refreshes its recency, so putting key 3 evicts key 2.',
      },
    ],
    starterCode: {
      javascript: `function runLruOperations(capacity, ops) {
  // Implement an O(1) LRU Cache and return outputs for each "get" operation
  const cache = new Map();
  const results = [];

  for (const op of ops) {
    if (op[0] === 'get') {
      const key = op[1];
      if (!cache.has(key)) {
        results.push(-1);
      } else {
        const val = cache.get(key);
        cache.delete(key);
        cache.set(key, val);
        results.push(val);
      }
    } else if (op[0] === 'put') {
      const [_, key, value] = op;
      // TODO: update existing key or evict least recently used key at capacity
    }
  }

  return results;
}`,
      typescript: `type Op = ['get', number] | ['put', number, number];

export function runLruOperations(capacity: number, ops: Op[]): number[] {
  // Implement O(1) get/put using a Doubly Linked List + Hash Map (or ordered Map)
  const results: number[] = [];
  return results;
}`,
      python: `class LRUCache:
    def __init__(self, capacity: int):
        self.capacity = capacity
        # Initialize hash map and doubly linked list sentinel nodes

    def get(self, key: int) -> int:
        # Return value if present and move node to most-recent position
        return -1

    def put(self, key: int, value: int) -> None:
        # Insert/update node and evict tail if over capacity
        pass`,
      java: `import java.util.*;

class LRUCache {
    public LRUCache(int capacity) {
        // Initialize capacity, map, and sentinel doubly linked list nodes
    }

    public int get(int key) {
        return -1;
    }

    public void put(int key, int value) {
    }
}`,
      cpp: `#include <unordered_map>
#include <list>
using namespace std;

class LRUCache {
public:
    explicit LRUCache(int capacity) {}

    int get(int key) {
        return -1;
    }

    void put(int key, int value) {}
};`,
    },
    optimalComplexity: {
      time: 'O(1) per get/put',
      space: 'O(capacity)',
    },
    evaluationRubric: [
      'Uses hash map paired with doubly linked list (or language-guaranteed ordered hash map) for true O(1) updates',
      'Correctly refreshes recency on both get() hits and put() key overwrites',
      'Handles capacity = 1 and repeated updates to the same key without premature eviction',
      'Explains memory trade-offs and concurrency considerations in multi-threaded services',
    ],
    socraticHints: [
      'Think about the two operations needed on every access: fast lookup by key, and fast repositioning to the front of an ordering. Which single structure fails at one of these?',
      'A hash map gives O(1) lookup, while a doubly linked list gives O(1) removal and head insertion when you already hold a pointer to the node.',
      'Use dummy head and tail sentinel nodes in your doubly linked list so you eliminate null-pointer edge cases during eviction.',
    ],
    interviewerIntro:
      'Welcome! Today we are building an O(1) LRU cache from scratch. Walk me through your data structure choices first, and make sure we cover edge cases like updating an existing key at capacity.',
    localTestRunner: {
      functionName: 'runLruOperations',
      cases: [
        {
          label: 'Evicts least recently used key',
          argsExpr: '[2, [["put",1,10],["put",2,20],["get",1],["put",3,30],["get",2],["get",3]]]',
          expectedJson: '[10,-1,30]',
        },
        {
          label: 'Overwrite refreshes recency',
          argsExpr: '[2, [["put",1,1],["put",2,2],["put",1,9],["put",3,3],["get",1],["get",2]]]',
          expectedJson: '[9,-1]',
        },
      ],
    },
  },
  {
    id: 'q-async-pool',
    title: 'Bounded Async Task Scheduler',
    role: 'Frontend Engineering',
    category: 'Concurrency & Promises',
    difficulty: 'Medium',
    mode: 'Live Coding',
    estimatedMinutes: 25,
    prompt:
      'Implement a function `runWithConcurrencyLimit(tasks, limit)` that takes an array of zero-argument async task factories `() => Promise<T>` and a positive integer `limit`. At most `limit` tasks may run simultaneously. Return a Promise resolving to an array of results preserving the original input order, rejecting immediately if any task rejects.',
    constraints: [
      '1 <= limit <= 50',
      '0 <= tasks.length <= 1,000',
      'Preserve input index ordering in the returned results array',
      'Start the next queued task immediately when any running task settles',
    ],
    examples: [
      {
        input: 'tasks = [delay(30, "A"), delay(10, "B"), delay(5, "C")], limit = 2',
        output: '["A", "B", "C"]',
        explanation: 'A and B start together; B finishes first so C starts while A is still running, yet results stay ["A", "B", "C"].',
      },
    ],
    starterCode: {
      javascript: `async function runWithConcurrencyLimit(tasks, limit) {
  // Execute at most \`limit\` task functions in parallel and preserve order
  const results = new Array(tasks.length);
  // TODO: implement worker pool
  return results;
}`,
      typescript: `export async function runWithConcurrencyLimit<T>(
  tasks: Array<() => Promise<T>>,
  limit: number
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  // TODO: implement bounded worker pool preserving result indices
  return results;
}`,
      python: `import asyncio
from typing import Callable, Awaitable, List, TypeVar

T = TypeVar("T")

async def run_with_concurrency_limit(
    tasks: List[Callable[[], Awaitable[T]]],
    limit: int
) -> List[T]:
    # Use asyncio.Semaphore to cap in-flight coroutines while preserving order
    return []`,
      java: `import java.util.*;
import java.util.concurrent.*;

public class TaskScheduler {
    public <T> List<T> runWithConcurrencyLimit(List<Callable<T>> tasks, int limit) throws Exception {
        return new ArrayList<>();
    }
}`,
      cpp: `#include <vector>
#include <functional>
using namespace std;

// Sketch a bounded thread-pool dispatcher preserving output order`,
    },
    optimalComplexity: {
      time: 'O(N) scheduling overhead',
      space: 'O(N) for results + O(limit) active workers',
    },
    evaluationRubric: [
      'Avoids batching with sequential Promise.all chunks (which stalls on the slowest item per batch)',
      'Preserves original index order regardless of completion order',
      'Handles empty tasks array and limit > tasks.length cleanly',
      'Propagates errors cleanly without unhandled promise rejections',
    ],
    socraticHints: [
      'Why is splitting the array into chunks of size `limit` and awaiting `Promise.all(chunk)` suboptimal when one task in a chunk is slow?',
      'Consider spawning `Math.min(limit, tasks.length)` async worker loops that pull the next shared index `nextIndex++`.',
      'Capture the current `index` in a local constant before `await tasks[index]()` so each worker writes to `results[index]` deterministically.',
    ],
    interviewerIntro:
      'Let us look at a practical frontend concurrency problem: throttling parallel API requests without losing output ordering. How would you prevent a slow request from blocking available worker slots?',
  },
  {
    id: 'q-merge-intervals',
    title: 'Merge Overlapping Meeting Intervals',
    role: 'Algorithms & Data Structures',
    category: 'Sorting & Intervals',
    difficulty: 'Easy',
    mode: 'Live Coding',
    estimatedMinutes: 20,
    prompt:
      'Given an array of intervals where `intervals[i] = [start_i, end_i]`, merge all overlapping intervals and return an array of the non-overlapping intervals that cover all the intervals in the input. Two intervals `[a, b]` and `[c, d]` overlap if `c <= b` (assuming `a <= c`).',
    constraints: [
      '1 <= intervals.length <= 10^4',
      '0 <= start_i <= end_i <= 10^4',
      'Input intervals are not guaranteed to be sorted',
    ],
    examples: [
      {
        input: 'intervals = [[1,3],[2,6],[8,10],[15,18]]',
        output: '[[1,6],[8,10],[15,18]]',
        explanation: 'Intervals [1,3] and [2,6] overlap and merge into [1,6].',
      },
      {
        input: 'intervals = [[1,4],[4,5]]',
        output: '[[1,5]]',
        explanation: 'Touching endpoints 4 and 4 are considered overlapping.',
      },
    ],
    starterCode: {
      javascript: `function mergeIntervals(intervals) {
  if (!intervals || intervals.length === 0) return [];
  // Sort by start time and merge overlapping intervals
  const sorted = intervals.map((item) => [...item]).sort((a, b) => a[0] - b[0]);
  const merged = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const [start, end] = sorted[i];
    const last = merged[merged.length - 1];
    // TODO: compare start against last[1]
  }

  return merged;
}`,
      typescript: `export function mergeIntervals(intervals: number[][]): number[][] {
  if (intervals.length === 0) return [];
  // TODO: sort by start time and merge overlapping spans
  return [];
}`,
      python: `from typing import List

def merge_intervals(intervals: List[List[int]]) -> List[List[int]]:
    if not intervals:
        return []
    # Sort by start coordinate and merge overlapping ranges
    return []`,
      java: `import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        return new int[0][0];
    }
}`,
      cpp: `#include <vector>
#include <algorithm>
using namespace std;

vector<vector<int>> mergeIntervals(vector<vector<int>>& intervals) {
    return {};
}`,
    },
    optimalComplexity: {
      time: 'O(N log N)',
      space: 'O(N) output / O(log N) sort stack',
    },
    evaluationRubric: [
      'Sorts intervals by start time before linear scan',
      'Handles nested intervals like [1,10] and [2,5] using Math.max for end time',
      'Avoids mutating caller input array unexpectedly',
      'Handles empty array, single interval, and touching endpoints cleanly',
    ],
    socraticHints: [
      'If you inspect intervals in arbitrary order, merging becomes quadratic. What ordering guarantees that any overlapping interval appears immediately next to the current merged block?',
      'After sorting by start time, you only ever need to compare the next interval with the very last interval in your output list.',
      'Be careful when an interval is completely contained inside the previous one: `[1, 10]` followed by `[2, 4]` should stay `[1, 10]`, not shrink to `[1, 4]`.',
    ],
    interviewerIntro:
      'Let us warm up with an interval scheduling classic. Pay close attention to unsorted inputs and nested intervals where a shorter meeting sits entirely inside a longer one.',
    localTestRunner: {
      functionName: 'mergeIntervals',
      cases: [
        {
          label: 'Standard overlap merge',
          argsExpr: '[[[1,3],[2,6],[8,10],[15,18]]]',
          expectedJson: '[[1,6],[8,10],[15,18]]',
        },
        {
          label: 'Unsorted and nested intervals',
          argsExpr: '[[[5,7],[1,10],[2,4]]]',
          expectedJson: '[[1,10]]',
        },
        {
          label: 'Touching endpoints',
          argsExpr: '[[[1,4],[4,5]]]',
          expectedJson: '[[1,5]]',
        },
      ],
    },
  },
  {
    id: 'q-word-ladder',
    title: 'Shortest Transformation Sequence (Word Ladder)',
    role: 'Algorithms & Data Structures',
    category: 'Graphs & BFS',
    difficulty: 'Hard',
    mode: 'Live Coding',
    estimatedMinutes: 40,
    prompt:
      'Given `beginWord`, `endWord`, and a dictionary `wordList`, return the number of words in the shortest transformation sequence from `beginWord` to `endWord` such that only one letter can be changed at a time and every intermediate word must exist in `wordList`. Return `0` if no valid transformation sequence exists.',
    constraints: [
      '1 <= beginWord.length <= 10',
      'endWord.length == beginWord.length',
      '1 <= wordList.length <= 5,000',
      'All words consist of lowercase English letters',
    ],
    examples: [
      {
        input: 'beginWord = "hit", endWord = "cog", wordList = ["hot","dot","dog","lot","log","cog"]',
        output: '5',
        explanation: '"hit" -> "hot" -> "dot" -> "dog" -> "cog" contains 5 words.',
      },
    ],
    starterCode: {
      javascript: `function ladderLength(beginWord, endWord, wordList) {
  const dict = new Set(wordList);
  if (!dict.has(endWord)) return 0;
  // TODO: implement BFS (or bidirectional BFS) for shortest path
  return 0;
}`,
      typescript: `export function ladderLength(
  beginWord: string,
  endWord: string,
  wordList: string[]
): number {
  const dict = new Set(wordList);
  if (!dict.has(endWord)) return 0;
  return 0;
}`,
      python: `from collections import deque
from typing import List

def ladder_length(begin_word: str, end_word: str, word_list: List[str]) -> int:
    word_set = set(word_list)
    if end_word not in word_set:
        return 0
    return 0`,
      java: `import java.util.*;

class Solution {
    public int ladderLength(String beginWord, String endWord, List<String> wordList) {
        return 0;
    }
}`,
      cpp: `#include <string>
#include <vector>
#include <unordered_set>
using namespace std;

int ladderLength(string beginWord, string endWord, vector<string>& wordList) {
    return 0;
}`,
    },
    optimalComplexity: {
      time: 'O(N * L^2) or O(N * L * 26)',
      space: 'O(N * L)',
    },
    evaluationRubric: [
      'Models problem as unweighted shortest-path graph traversal via BFS',
      'Avoids O(N^2 * L) pairwise comparison using wildcard buckets or 26-letter substitution',
      'Marks words visited upon enqueue to prevent cycles and duplicate expansions',
      'Discusses bidirectional BFS optimization for branching factor reduction',
    ],
    socraticHints: [
      'Since every single-character edit has cost 1, which traversal algorithm guarantees discovering the shortest transformation first?',
      'Instead of comparing every word against all 5,000 other words, consider either replacing each character index with a-z or precomputing wildcard patterns like `h*t`.',
      'If `endWord` is not in `wordList`, you can short-circuit immediately and return 0.',
    ],
    interviewerIntro:
      'This is a hard graph modeling question. Before writing code, explain how you will generate neighbors efficiently without paying an O(N^2) adjacency-building cost.',
    localTestRunner: {
      functionName: 'ladderLength',
      cases: [
        {
          label: 'Valid 5-word sequence',
          argsExpr: '["hit", "cog", ["hot","dot","dog","lot","log","cog"]]',
          expectedJson: '5',
        },
        {
          label: 'Unreachable target returns 0',
          argsExpr: '["hit", "cog", ["hot","dot","dog","lot","log"]]',
          expectedJson: '0',
        },
      ],
    },
  },
  {
    id: 'q-rate-limiter',
    title: 'Distributed Sliding-Window Rate Limiter',
    role: 'System Design',
    category: 'Traffic Management & Architecture',
    difficulty: 'Hard',
    mode: 'System Design',
    estimatedMinutes: 35,
    prompt:
      'Design a distributed API rate limiter supporting 100,000 requests/second across multiple stateless API gateway instances. Clients have per-API-key quotas (e.g., 100 requests per 60-second sliding window). Implement a core sliding-window counter or log check in code and outline your distributed Redis/atomic Lua execution architecture, failover behavior, and clock-skew mitigations in the explanation panel.',
    constraints: [
      'P99 rate-limit check latency < 5ms',
      'Must avoid fixed-window boundary burst spikes (2x burst at minute rollover)',
      'Graceful degradation policy if the central Redis cluster experiences partial outage',
    ],
    examples: [
      {
        input: 'limit = 3, windowMs = 1000, timestamps = [0, 200, 400, 600, 1100]',
        output: '[true, true, true, false, true]',
        explanation: 'At t=600, 3 requests exist in (-400, 600], so it is rejected; at t=1100, t=0 expired so it passes.',
      },
    ],
    starterCode: {
      javascript: `function evaluateRateLimit(limit, windowMs, timestamps) {
  // Sliding window log or counter for a single API key
  const accepted = [];
  const windowQueue = [];

  for (const ts of timestamps) {
    // TODO: evict timestamps older than or equal to ts - windowMs
    // Accept if windowQueue.length < limit
  }

  return accepted;
}`,
      typescript: `export function evaluateRateLimit(
  limit: number,
  windowMs: number,
  timestamps: number[]
): boolean[] {
  const accepted: boolean[] = [];
  // TODO: implement sliding-window check and describe distributed Redis architecture in notes
  return accepted;
}`,
      python: `from collections import deque
from typing import List

def evaluate_rate_limit(limit: int, window_ms: int, timestamps: List[int]) -> List[bool]:
    accepted: List[bool] = []
    window = deque()
    return accepted`,
      java: `import java.util.*;

class RateLimiter {
    public List<Boolean> evaluate(int limit, long windowMs, long[] timestamps) {
        return new ArrayList<>();
    }
}`,
      cpp: `#include <vector>
#include <deque>
using namespace std;

vector<bool> evaluateRateLimit(int limit, long long windowMs, const vector<long long>& timestamps) {
    return {};
}`,
    },
    optimalComplexity: {
      time: 'O(1) amortized per request',
      space: 'O(limit) per active client key',
    },
    evaluationRubric: [
      'Correctly implements sliding window eviction without off-by-one boundary bugs',
      'Explains atomic Redis operations (Lua script or ZREMRANGEBYSCORE + ZCARD + ZADD) to avoid race conditions',
      'Compares Token Bucket, Sliding Window Log, and Sliding Window Counter memory trade-offs',
      'Addresses fail-open vs fail-closed resilience when Redis is degraded',
    ],
    socraticHints: [
      'Why does a simple read-then-increment in two separate Redis round-trips fail under high concurrency?',
      'In the code implementation, remember to evict expired timestamps before checking the current window size, and do not push rejected timestamps into the window.',
      'For large quotas (e.g., 10,000 req/min), storing every timestamp is expensive—how can a weighted Sliding Window Counter approximate accuracy in O(1) memory?',
    ],
    interviewerIntro:
      'Let us combine systems thinking with clean code. Implement the sliding-window evaluation logic in the editor, and use the explanation panel to walk me through how you would scale this across 20 API gateway nodes.',
    localTestRunner: {
      functionName: 'evaluateRateLimit',
      cases: [
        {
          label: 'Sliding window rejects burst then recovers',
          argsExpr: '[3, 1000, [0, 200, 400, 600, 1100]]',
          expectedJson: '[true,true,true,false,true]',
        },
        {
          label: 'Rejected requests do not consume quota',
          argsExpr: '[2, 500, [0, 100, 200, 500]]',
          expectedJson: '[true,true,false,true]',
        },
      ],
    },
  },
  {
    id: 'q-cursor-pagination',
    title: 'Cursor-Based Feed Pagination API',
    role: 'Full-Stack Engineering',
    category: 'API Design & Databases',
    difficulty: 'Medium',
    mode: 'Live Coding',
    estimatedMinutes: 25,
    prompt:
      'Offset-based SQL pagination (`LIMIT 20 OFFSET 2000`) degrades on large tables and duplicates items when new rows are inserted. Implement `paginateFeed(items, cursor, pageSize)` over a feed sorted by `(createdAt DESC, id DESC)` using an opaque Base64 cursor encoding `{ createdAt, id }`, returning `{ data, nextCursor, hasMore }`.',
    constraints: [
      'Handle tie-breaking when two items share the identical createdAt timestamp',
      'Return nextCursor = null when no further pages exist',
      'Gracefully reject or guard malformed cursors without crashing',
    ],
    examples: [
      {
        input: 'items = [{id:"c",createdAt:300},{id:"b",createdAt:200},{id:"a",createdAt:200}], pageSize = 2',
        output: 'page 1 returns [c, b] with nextCursor encoding {createdAt:200, id:"b"}',
        explanation: 'Tie-breaking on id ensures item "a" at createdAt=200 is not skipped on page 2.',
      },
    ],
    starterCode: {
      javascript: `function paginateFeed(items, cursor, pageSize) {
  // Sort deterministically by createdAt DESC, then id DESC
  // Filter items strictly after decoded cursor, slice pageSize + 1 to detect hasMore
  return { data: [], nextCursor: null, hasMore: false };
}`,
      typescript: `interface FeedItem {
  id: string;
  createdAt: number;
  title: string;
}

export function paginateFeed(
  items: FeedItem[],
  cursor: string | null,
  pageSize: number
): { data: FeedItem[]; nextCursor: string | null; hasMore: boolean } {
  return { data: [], nextCursor: null, hasMore: false };
}`,
      python: `import base64, json
from typing import List, Dict, Optional, Any

def paginate_feed(items: List[Dict[str, Any]], cursor: Optional[str], page_size: int) -> Dict[str, Any]:
    return {"data": [], "nextCursor": None, "hasMore": False}`,
      java: `import java.util.*;

public class FeedPaginator {
    // Implement deterministic cursor-based pagination with composite tie-breaker
}`,
      cpp: `// Implement cursor-based pagination with (createdAt DESC, id DESC) ordering`,
    },
    optimalComplexity: {
      time: 'O(log N + K) with composite B-Tree index',
      space: 'O(K) per page',
    },
    evaluationRubric: [
      'Uses composite keyset comparison (createdAt, id) so equal timestamps never drop rows',
      'Fetches pageSize + 1 rows to compute hasMore accurately without a separate COUNT(*)',
      'Validates malformed or tampered cursor tokens safely',
      'Explains the matching SQL index `(created_at DESC, id DESC)` in explanation notes',
    ],
    socraticHints: [
      'What happens if you paginate solely by `createdAt < cursor.createdAt` and two posts were created in the exact same millisecond?',
      'To determine `hasMore` without scanning the whole dataset, try slicing `pageSize + 1` records and popping the extra one.',
      'In SQL, tuple comparison `(created_at, id) < ($1, $2)` aligns directly with a composite index.',
    ],
    interviewerIntro:
      'Production feeds frequently break with duplicate or skipped items under offset pagination. Walk me through how you would design a resilient keyset cursor paginator.',
  },
  {
    id: 'q-circuit-breaker',
    title: 'Resilient Microservice Circuit Breaker',
    role: 'Cloud & DevOps',
    category: 'Fault Tolerance & Reliability',
    difficulty: 'Medium',
    mode: 'Debugging & Review',
    estimatedMinutes: 30,
    prompt:
      'A downstream payment service is experiencing intermittent 503 timeouts, causing cascading thread exhaustion upstream. Implement a three-state Circuit Breaker (`CLOSED`, `OPEN`, `HALF_OPEN`) with `failureThreshold` and `resetTimeoutMs`. When failures reach `failureThreshold`, transition to `OPEN` and fast-fail subsequent calls until `resetTimeoutMs` elapses, then allow a probe request in `HALF_OPEN`.',
    constraints: [
      'Consecutive failure counter resets to 0 on any successful call',
      'In HALF_OPEN, a successful probe closes the circuit; a failed probe immediately re-opens it',
      'Provide clean state introspection for health-check observability',
    ],
    examples: [
      {
        input: 'failureThreshold = 2, resetTimeoutMs = 5000; 2 failures -> call at t+1000ms -> call at t+6000ms',
        output: 't+1000ms fast-fails without invoking downstream; t+6000ms transitions to HALF_OPEN and probes downstream',
      },
    ],
    starterCode: {
      javascript: `class CircuitBreaker {
  constructor(failureThreshold = 3, resetTimeoutMs = 5000, nowFn = () => Date.now()) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.nowFn = nowFn;
    this.state = 'CLOSED';
    this.failures = 0;
    this.openedAt = null;
  }

  async execute(action) {
    // TODO: enforce CLOSED -> OPEN -> HALF_OPEN transitions
    return action();
  }
}`,
      typescript: `type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  public state: BreakerState = 'CLOSED';
  private failures = 0;
  private openedAt: number | null = null;

  constructor(
    private readonly failureThreshold = 3,
    private readonly resetTimeoutMs = 5000,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  async execute<T>(action: () => Promise<T>): Promise<T> {
    // TODO: implement state transitions and fast-fail behavior
    return action();
  }
}`,
      python: `import time
from typing import Callable, TypeVar

T = TypeVar("T")

class CircuitBreaker:
    def __init__(self, failure_threshold: int = 3, reset_timeout_s: float = 5.0):
        self.state = "CLOSED"
        self.failures = 0
        self.failure_threshold = failure_threshold
        self.reset_timeout_s = reset_timeout_s
        self.opened_at = None`,
      java: `public class CircuitBreaker {
    enum State { CLOSED, OPEN, HALF_OPEN }
    private State state = State.CLOSED;
}`,
      cpp: `enum class BreakerState { CLOSED, OPEN, HALF_OPEN };`,
    },
    optimalComplexity: {
      time: 'O(1) per call check',
      space: 'O(1)',
    },
    evaluationRubric: [
      'Implements all three states (CLOSED, OPEN, HALF_OPEN) and valid transition edges',
      'Fast-fails during OPEN without calling downstream action',
      'Prevents stampeding herd in HALF_OPEN (discusses single-probe or concurrency guard)',
      'Explains integration with retries, exponential backoff, and jitter',
    ],
    socraticHints: [
      'Before executing the downstream call in OPEN state, check whether `nowFn() - this.openedAt >= this.resetTimeoutMs`.',
      'What happens if 50 concurrent requests arrive at the exact millisecond the circuit enters HALF_OPEN? Think about guarding the probe.',
      'Remember to rethrow the downstream error after recording the failure so callers still observe failure semantics.',
    ],
    interviewerIntro:
      'Cascading failures are one of the fastest ways to take down a microservice fleet. Let us build a clean circuit breaker state machine and talk through how you prevent thundering herds during recovery.',
  },
  {
    id: 'q-react-debounce-stale',
    title: 'Fix Stale Async Search Race Condition',
    role: 'Frontend Engineering',
    category: 'React & Async Correctness',
    difficulty: 'Easy',
    mode: 'Debugging & Review',
    estimatedMinutes: 20,
    prompt:
      'A typeahead search component fires `fetchResults(query)` on every keystroke. When a user types `"react"` quickly, an earlier slow request for `"re"` resolves after `"react"`, overwriting the UI with stale results. Implement a safe `createLatestRequestGuard(fetcher)` utility (or React hook) that cancels or ignores out-of-order responses using `AbortController` and sequence IDs.',
    constraints: [
      'Out-of-order responses must never resolve into stale UI updates',
      'Abort previous in-flight requests when a newer query begins',
      'Ignore AbortError cleanly without surfacing false error banners',
    ],
    examples: [
      {
        input: 'query("re") takes 300ms, query("react") takes 40ms',
        output: 'Only "react" commits to state; "re" is aborted/ignored.',
      },
    ],
    starterCode: {
      javascript: `function createLatestRequestGuard(fetcher) {
  let latestId = 0;
  let controller = null;

  return async function run(query, onResult, onError) {
    // TODO: abort previous request, increment request id, and guard stale settlement
  };
}`,
      typescript: `export function createLatestRequestGuard<T>(
  fetcher: (query: string, signal: AbortSignal) => Promise<T>
) {
  let latestId = 0;
  let activeController: AbortController | null = null;

  return async function run(
    query: string,
    onResult: (data: T) => void,
    onError: (err: unknown) => void
  ): Promise<void> {
    // TODO: implement cancellation and sequence guard
  };
}`,
      python: `# Frontend async race condition guard (TypeScript / JavaScript recommended)`,
      java: `// Frontend async race condition guard (TypeScript / JavaScript recommended)`,
      cpp: `// Frontend async race condition guard (TypeScript / JavaScript recommended)`,
    },
    optimalComplexity: {
      time: 'O(1) per dispatch',
      space: 'O(1)',
    },
    evaluationRubric: [
      'Uses both AbortController cancellation and monotonic sequence ID check for defense-in-depth',
      'Suppresses AbortError so cancelled requests do not trigger UI error states',
      'Explains React useEffect cleanup function preventing updates after unmount',
      'Discusses combining debouncing with request cancellation',
    ],
    socraticHints: [
      'Why is `AbortController` alone sometimes not enough if a custom fetcher does not honor `signal` or resolves right as abort fires?',
      'Assign each invocation `const requestId = ++latestId` and verify `requestId === latestId` before calling `onResult` or `onError`.',
      'Check `err?.name === "AbortError"` in the catch block so intentional cancellations stay silent.',
    ],
    interviewerIntro:
      'Stale async race conditions are one of the most common real-world frontend bugs. Show me how you would make rapid typeahead queries completely immune to out-of-order network responses.',
  },
];

export const SEED_SESSIONS: InterviewSessionRecord[] = [
  {
    id: 'sess-001',
    questionId: 'q-merge-intervals',
    questionTitle: 'Merge Overlapping Meeting Intervals',
    role: 'Algorithms & Data Structures',
    difficulty: 'Easy',
    language: 'typescript',
    completedAt: '2026-11-28T15:20:00.000Z',
    durationMinutes: 18,
    hintsUsed: 1,
    codeSnapshot: `export function mergeIntervals(intervals: number[][]): number[][] {
  if (intervals.length <= 1) return intervals.map((i) => [...i]);
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged: number[][] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    if (sorted[i][0] <= last[1]) {
      last[1] = Math.max(last[1], sorted[i][1]);
    } else {
      merged.push([...sorted[i]]);
    }
  }
  return merged;
}`,
    explanationSnapshot:
      'Sorted intervals by start time in O(n log n), then merged greedily in a single linear pass using Math.max for nested intervals.',
    evaluation: {
      overallScore: 76,
      verdict: 'Hire',
      avatarMood: 'impressed',
      rubricBreakdown: {
        correctness: 84,
        timeSpaceComplexity: 80,
        codeQuality: 76,
        communication: 70,
        edgeCases: 68,
      },
      timeComplexityDetected: 'O(N log N)',
      spaceComplexityDetected: 'O(N)',
      strengths: [
        'Cleanly avoided mutating the input array before sorting.',
        'Correctly handled nested intervals with Math.max on the end coordinate.',
      ],
      improvements: [
        'State the space complexity of sorting explicitly before coding.',
        'Mention how you would handle streaming intervals using an interval tree.',
      ],
      optimalApproach:
        'Sort by start coordinate in O(N log N) and merge in a single linear sweep comparing current start against previous merged end.',
      followUpQuestion:
        'How would your design change if intervals arrived continuously in a live stream and you needed to query merged ranges at any moment?',
      interviewerFeedback:
        'Solid solution with clean immutability habits. Tightening your upfront complexity analysis and discussing streaming trade-offs would push this into Strong Hire territory.',
    },
  },
  {
    id: 'sess-002',
    questionId: 'q-async-pool',
    questionTitle: 'Bounded Async Task Scheduler',
    role: 'Frontend Engineering',
    difficulty: 'Medium',
    language: 'typescript',
    completedAt: '2026-11-30T18:45:00.000Z',
    durationMinutes: 27,
    hintsUsed: 1,
    codeSnapshot: `export async function runWithConcurrencyLimit<T>(tasks: Array<() => Promise<T>>, limit: number): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < tasks.length) {
      const idx = nextIndex++;
      results[idx] = await tasks[idx]();
    }
  }
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}`,
    explanationSnapshot:
      'Spawns min(limit, tasks.length) async worker coroutines pulling from a shared index so slow tasks never stall remaining worker slots.',
    evaluation: {
      overallScore: 86,
      verdict: 'Strong Hire',
      avatarMood: 'impressed',
      rubricBreakdown: {
        correctness: 90,
        timeSpaceComplexity: 88,
        codeQuality: 86,
        communication: 82,
        edgeCases: 80,
      },
      timeComplexityDetected: 'O(N) scheduling',
      spaceComplexityDetected: 'O(N + limit)',
      strengths: [
        'Used a true worker-pool pattern instead of naive sequential Promise.all batching.',
        'Preserved deterministic index ordering cleanly across asynchronous completions.',
      ],
      improvements: [
        'Validate limit >= 1 upfront so a zero or negative limit fails fast instead of hanging.',
      ],
      optimalApproach:
        'Launch Math.min(limit, tasks.length) concurrent async loops claiming the next index atomically in the JS event loop.',
      followUpQuestion:
        'How would you extend this scheduler to support per-task retries with exponential backoff and an overall AbortSignal?',
      interviewerFeedback:
        'Excellent concurrency intuition. Your worker-pool design maximizes throughput while staying remarkably concise and readable.',
    },
  },
  {
    id: 'sess-003',
    questionId: 'q-lru-cache',
    questionTitle: 'Design an O(1) LRU Cache',
    role: 'Backend Systems',
    difficulty: 'Medium',
    language: 'python',
    completedAt: '2026-12-01T14:10:00.000Z',
    durationMinutes: 34,
    hintsUsed: 2,
    codeSnapshot: `class Node:
    def __init__(self, key=0, val=0):
        self.key, self.val = key, val
        self.prev = self.next = None`,
    explanationSnapshot:
      'Used dictionary + doubly linked list with head/tail sentinels so both get and put stay O(1).',
    evaluation: {
      overallScore: 79,
      verdict: 'Hire',
      avatarMood: 'impressed',
      rubricBreakdown: {
        correctness: 82,
        timeSpaceComplexity: 86,
        codeQuality: 78,
        communication: 75,
        edgeCases: 72,
      },
      timeComplexityDetected: 'O(1)',
      spaceComplexityDetected: 'O(capacity)',
      strengths: [
        'Sentinel head/tail nodes eliminated null pointer branches cleanly.',
        'Correctly updated dictionary reference during key eviction.',
      ],
      improvements: [
        'Remember to remove the old node before re-inserting when put() updates an existing key.',
        'Discuss lock striping or reader-writer locks for thread safety.',
      ],
      optimalApproach:
        'Pair a hash map pointing directly to doubly linked list nodes with dummy sentinels for branch-free O(1) insertion and removal.',
      followUpQuestion:
        'If this cache serves 50k reads/sec across 16 CPU cores, why does a single mutex become a bottleneck and how would you shard it?',
      interviewerFeedback:
        'Strong grasp of O(1) pointer manipulation. Adding explicit guards for capacity=0 and thread-safety analysis will make this rock solid.',
    },
  },
  {
    id: 'sess-004',
    questionId: 'q-rate-limiter',
    questionTitle: 'Distributed Sliding-Window Rate Limiter',
    role: 'System Design',
    difficulty: 'Hard',
    language: 'typescript',
    completedAt: '2026-12-03T16:30:00.000Z',
    durationMinutes: 39,
    hintsUsed: 1,
    codeSnapshot: `export function evaluateRateLimit(limit: number, windowMs: number, timestamps: number[]): boolean[] {
  const queue: number[] = [];
  let head = 0;
  return timestamps.map((ts) => {
    while (head < queue.length && queue[head] <= ts - windowMs) head++;
    if (queue.length - head < limit) {
      queue.push(ts);
      return true;
    }
    return false;
  });
}`,
    explanationSnapshot:
      'Used Redis Lua script for atomic ZREMRANGEBYSCORE + ZCARD + ZADD to prevent race conditions across gateways, with fail-open fallback on Redis timeout.',
    evaluation: {
      overallScore: 89,
      verdict: 'Strong Hire',
      avatarMood: 'impressed',
      rubricBreakdown: {
        correctness: 92,
        timeSpaceComplexity: 90,
        codeQuality: 87,
        communication: 90,
        edgeCases: 84,
      },
      timeComplexityDetected: 'O(1) amortized',
      spaceComplexityDetected: 'O(limit)',
      strengths: [
        'Used a head pointer index to avoid O(N) Array.shift overhead.',
        'Articulated atomic Redis Lua execution and fail-open vs fail-closed trade-offs clearly.',
      ],
      improvements: [
        'Compact the queue periodically when head grows large in long-running processes.',
      ],
      optimalApproach:
        'Combine a bounded ring buffer or Redis sliding-window counter executed atomically via Lua with explicit TTL cleanup.',
      followUpQuestion:
        'How would you synchronize quota enforcement across two geographically distant regions without adding 120ms cross-region RTT to every API call?',
      interviewerFeedback:
        'Impressive systems depth and clean implementation. Your awareness of Array.shift complexity and atomic Redis scripts stood out immediately.',
    },
  },
  {
    id: 'sess-005',
    questionId: 'q-circuit-breaker',
    questionTitle: 'Resilient Microservice Circuit Breaker',
    role: 'Cloud & DevOps',
    difficulty: 'Medium',
    language: 'typescript',
    completedAt: '2026-12-04T11:15:00.000Z',
    durationMinutes: 29,
    hintsUsed: 0,
    codeSnapshot: `export class CircuitBreaker {
  public state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private failures = 0;
  private openedAt: number | null = null;
}`,
    explanationSnapshot:
      'Implemented CLOSED, OPEN, and HALF_OPEN state machine with injectable clock function for deterministic unit testing and single-probe guard.',
    evaluation: {
      overallScore: 91,
      verdict: 'Strong Hire',
      avatarMood: 'impressed',
      rubricBreakdown: {
        correctness: 93,
        timeSpaceComplexity: 90,
        codeQuality: 92,
        communication: 88,
        edgeCases: 90,
      },
      timeComplexityDetected: 'O(1)',
      spaceComplexityDetected: 'O(1)',
      strengths: [
        'Injected a clock function for deterministic, flake-free unit tests.',
        'Completed with zero hints and cleanly handled HALF_OPEN probe failures.',
      ],
      improvements: [
        'Consider exposing rolling error-rate windows alongside consecutive failure counts.',
      ],
      optimalApproach:
        'Track state transitions cleanly with a single-flight probe lock in HALF_OPEN and pair upstream callers with jittered backoff.',
      followUpQuestion:
        'How should your circuit breaker distinguish client 4xx validation errors from downstream 5xx infrastructure faults?',
      interviewerFeedback:
        'Production-grade engineering. Designing for testability with an injectable clock and handling half-open probes cleanly shows strong operational judgment.',
    },
  },
];
