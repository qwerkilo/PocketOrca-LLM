package com.dawoer.npullm.rag;

/**
 * RAG 服务端的业务窄接口（vc253）。
 *
 * 为什么需要它：{@link RagServer} 只做 HTTP 分发（路由 / key 门 / 参数解析 /
 * 错误码），业务全在 {@link RagService}。但 RagService 是 {@code final} 且构造器
 * 私有 + 绑 Android（RagStore / RagEmbedClient / RagIndexer），PC JVM 的逻辑门
 * 构造不出一个假的来。于是 RagServer 只依赖本接口，逻辑门用一个记录实参的 stub
 * 就能驱动 serve() 的全路由与参数契约（含 vc159 GET 分支 min_score 那类修复）。
 *
 * 只放 serve() 真正调到的四个方法；/v1/embeddings 的透传走 RagEmbedClient、
 * 不经这里。
 */
public interface RagApi {

    /** 库/块数、嵌入进程、索引进度。 */
    String status();

    /** 索引一个目录。 */
    String index(String dirUri, boolean rebuild);

    /**
     * 检索。参数含义与 {@link RagService#search(String, int, float, long, boolean, int)}
     * 一致：minScore&lt;0 = 用默认，libId&gt;0 = 只查该库，fileCap&lt;0 = 默认配额、
     * 0 = 不限。
     */
    String search(String query, int topK, float minScore, long libId,
                  boolean includeChat, int fileCap);

    /** 删除一个库。 */
    String drop(long libId);
}