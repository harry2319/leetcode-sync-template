const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const USER_STATUS_QUERY = `
  query userStatus {
    userStatus {
      isSignedIn
      username
    }
  }
`;

const SUBMISSION_LIST_QUERY = `
  query submissionList($offset: Int!, $limit: Int!, $questionSlug: String) {
    submissionList(offset: $offset, limit: $limit, questionSlug: $questionSlug) {
      hasNext
      submissions {
        id
        title
        titleSlug
        statusDisplay
        timestamp
        lang
      }
    }
  }
`;

const RECENT_AC_QUERY = `
  query recentAcSubmissionList($username: String!, $limit: Int!) {
    recentAcSubmissionList(username: $username, limit: $limit) {
      id
      title
      titleSlug
      timestamp
    }
  }
`;

const SUBMISSION_DETAILS_QUERY = `
  query submissionDetails($submissionId: Int!) {
    submissionDetails(submissionId: $submissionId) {
      runtimeDisplay
      runtimePercentile
      memoryDisplay
      memoryPercentile
      code
      timestamp
      lang {
        name
        verboseName
      }
      question {
        questionId
        questionFrontendId
        title
        titleSlug
        difficulty
        content
      }
    }
  }
`;

const QUESTION_DATA_QUERY = `
  query questionData($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionId
      questionFrontendId
      title
      titleSlug
      difficulty
      content
    }
  }
`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates a LeetCode GraphQL client authenticated via session cookies.
 */
export function createLeetCodeClient({
  session = process.env.LEETCODE_SESSION,
  csrf = process.env.LEETCODE_CSRF,
  fetchImpl = globalThis.fetch,
  pageDelayMs = 350,
} = {}) {
  if (!session?.trim() || !csrf?.trim()) {
    throw new Error(
      'AUTHENTICATION ERROR: Missing LEETCODE_SESSION or LEETCODE_CSRF environment variables. ' +
        'Set both secrets before running the sync.'
    );
  }

  if (typeof fetchImpl !== 'function') {
    throw new Error('Global fetch is unavailable. Node.js 20+ is required.');
  }

  const headers = {
    'Content-Type': 'application/json',
    Cookie: `LEETCODE_SESSION=${session.trim()}; csrftoken=${csrf.trim()}`,
    'x-csrftoken': csrf.trim(),
    Referer: 'https://leetcode.com',
    Origin: 'https://leetcode.com',
    'User-Agent': DEFAULT_USER_AGENT,
  };

  async function graphql(query, variables = {}, attempt = 0) {
    const response = await fetchImpl(LEETCODE_GRAPHQL_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    });

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `AUTHENTICATION FAILED (HTTP ${response.status}): Your LEETCODE_SESSION or LEETCODE_CSRF cookie is invalid or expired. Please refresh your GitHub Secrets.`
      );
    }

    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      const backoffMs = 1000 * 2 ** attempt;
      await sleep(backoffMs);
      return graphql(query, variables, attempt + 1);
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`LeetCode GraphQL HTTP ${response.status}: ${body.slice(0, 300)}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        'AUTHENTICATION/NETWORK ERROR: LeetCode returned non-JSON response (cookies may be expired or blocked).'
      );
    }

    const payload = await response.json();
    if (Array.isArray(payload.errors) && payload.errors.length > 0) {
      const message = payload.errors.map((err) => err.message).join('; ');
      if (/auth|login|sign|csrf|permission/i.test(message)) {
        throw new Error(
          `AUTHENTICATION FAILED: ${message}. Please refresh LEETCODE_SESSION and LEETCODE_CSRF.`
        );
      }
      throw new Error(`LeetCode GraphQL error: ${message}`);
    }

    return payload.data;
  }

  /**
   * Verifies that the configured cookies belong to a signed-in LeetCode user.
   */
  async function verifyAuth() {
    const data = await graphql(USER_STATUS_QUERY);
    const status = data?.userStatus;
    if (!status?.isSignedIn || !status?.username) {
      throw new Error(
        'AUTHENTICATION FAILED: LeetCode session is not signed in. ' +
          'Your LEETCODE_SESSION or LEETCODE_CSRF cookie has expired — please update your secrets.'
      );
    }
    return status.username;
  }

  /**
   * Paginates the user's full submission history and returns deduplicated
   * accepted submissions (keeping the most recent AC per problem).
   */
  async function fetchAllAcceptedSubmissions() {
    const deduped = new Map();
    const limit = 20;
    let offset = 0;
    let hasNext = true;

    while (hasNext) {
      const data = await graphql(SUBMISSION_LIST_QUERY, {
        offset,
        limit,
        questionSlug: '',
      });

      const list = data?.submissionList;
      if (!list) {
        throw new Error(
          'Failed to fetch submissionList from LeetCode (cookies may have expired).'
        );
      }

      const submissions = list.submissions || [];
      for (const sub of submissions) {
        if (sub.statusDisplay !== 'Accepted') continue;
        const existing = deduped.get(sub.titleSlug);
        if (!existing || Number(sub.timestamp) > Number(existing.timestamp)) {
          deduped.set(sub.titleSlug, {
            titleSlug: sub.titleSlug,
            title: sub.title,
            submissionId: String(sub.id),
            timestamp: Number(sub.timestamp),
          });
        }
      }

      hasNext = Boolean(list.hasNext) && submissions.length > 0;
      offset += limit;
      if (hasNext && pageDelayMs > 0) {
        await sleep(pageDelayMs);
      }
    }

    return Array.from(deduped.values());
  }

  /**
   * Fetches recent accepted submissions for fast incremental daily runs.
   */
  async function fetchRecentAcceptedSubmissions(username, limit = 20) {
    const data = await graphql(RECENT_AC_QUERY, { username, limit });
    const recent = data?.recentAcSubmissionList;
    if (!Array.isArray(recent)) {
      throw new Error('Failed to fetch recentAcSubmissionList from LeetCode.');
    }

    const deduped = new Map();
    for (const sub of recent) {
      const existing = deduped.get(sub.titleSlug);
      if (!existing || Number(sub.timestamp) > Number(existing.timestamp)) {
        deduped.set(sub.titleSlug, {
          titleSlug: sub.titleSlug,
          title: sub.title,
          submissionId: String(sub.id),
          timestamp: Number(sub.timestamp),
        });
      }
    }

    return Array.from(deduped.values());
  }

  /**
   * Fetches full code, runtime/memory metrics, and problem metadata for a submission.
   */
  async function fetchSubmissionDetails(submissionId, titleSlugFallback) {
    const numericId = Number(submissionId);
    const data = await graphql(SUBMISSION_DETAILS_QUERY, { submissionId: numericId });
    const details = data?.submissionDetails;
    if (!details || typeof details.code !== 'string') {
      throw new Error(`Missing submissionDetails for submission ${submissionId}.`);
    }

    let question = details.question || {};
    const slug = question.titleSlug || titleSlugFallback;
    if (!question.content || !question.questionFrontendId || !question.difficulty) {
      const qData = await graphql(QUESTION_DATA_QUERY, { titleSlug: slug });
      if (qData?.question) {
        question = { ...question, ...qData.question };
      }
    }

    return {
      submissionId: String(submissionId),
      code: details.code,
      timestamp: Number(details.timestamp),
      lang: details.lang?.name || 'text',
      langVerbose: details.lang?.verboseName || details.lang?.name || 'Text',
      runtimeDisplay: details.runtimeDisplay || 'N/A',
      runtimePercentile: details.runtimePercentile,
      memoryDisplay: details.memoryDisplay || 'N/A',
      memoryPercentile: details.memoryPercentile,
      question: {
        questionFrontendId: String(question.questionFrontendId || question.questionId || '0'),
        title: question.title || slug,
        titleSlug: slug,
        difficulty: question.difficulty || 'Unknown',
        content: question.content || '<p>No description available.</p>',
      },
    };
  }

  return {
    verifyAuth,
    fetchAllAcceptedSubmissions,
    fetchRecentAcceptedSubmissions,
    fetchSubmissionDetails,
  };
}
