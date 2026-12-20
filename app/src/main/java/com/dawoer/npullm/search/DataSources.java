package com.dawoer.npullm.search;

/**
 * vc126: structured-data intent router (BRIEF-v150 §B). Decides whether a
 * chat query gets a structured line (quote/weather) and renders it; all
 * miss/failure paths yield null so the caller silently falls back to the
 * plain search path. Zero network here — providers own their fetches.
 *
 * Priority: quote > weather (a query matching both is treated as quote).
 */
public class DataSources {

    /** Route + fetch + render with the production HTTP fetcher. */
    public static String structuredLine(String query) {
        return structuredLine(query, new SearchService.HttpFetcher());
    }

    /** Route + fetch + render. Returns one structured line (≤200 chars)
     *  or null (= no structured result, plain search proceeds). The
     *  fetcher is injected so the gate can drive lookup()/fetch() without
     *  network (C2); production uses HttpFetcher. */
    public static String structuredLine(String query, SearchService.Fetcher fetcher) {
        if (query == null) return null;
        String q = query.trim();
        if (q.length() == 0) return null;
        QuoteProvider qp = new QuoteProvider(fetcher);
        if (QuoteProvider.isQuoteIntent(q)) {
            try {
                return QuoteProvider.render(qp.lookup(q));
            } catch (Throwable t) {
                return null; // never break the search path
            }
        }
        if (OpenMeteoProvider.isWeatherIntent(q)) {
            try {
                return OpenMeteoProvider.render(
                        new OpenMeteoProvider(fetcher).lookup(q));
            } catch (Throwable t) {
                return null;
            }
        }
        return null;
    }
}
