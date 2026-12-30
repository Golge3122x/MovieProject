import { session } from "./session.js";

export const baseUrl = document.body.dataset.root + "ajax/";

// Bu ayarlar yalnızca ilgili $.ajax çağrısında geçerlidir.
export const publicRequest = {
    dataType: "json",
    timeout: 12_000
};

export const authenticatedRequest = {
    ...publicRequest,
    beforeSend(xhr) {
        const token = session?.accessToken;
        if (!token) return false;

        xhr.setRequestHeader("Authorization", "Bearer " + token);
        xhr.fail(() => {
            // Eski bir isteğin yanıtı yeni oturumu kapatmamalı.
            if (xhr.status === 401 && session?.accessToken === token) {
                window.dispatchEvent(new Event("session-expired"));
            }
        });
    }
};

function apiError(status, message) {
    const technicalDetails = /sql|exception|procedure|server|connection/i;
    if (
        !message ||
        typeof message !== "string" ||
        message.length > 220 ||
        technicalDetails.test(message)
    ) {
        message = "İşlem tamamlanamadı.";
    }
    return Object.assign(new Error(message), { status });
}

export function readData(result, _, xhr) {
    // MovieAPI yanıtlarında success alanının iki farklı yazımı var.
    if (result == null || result.success === false || result.succes === false) {
        throw apiError(xhr.status, result?.errorMessage);
    }

    // data: null geçerli bir yanıttır. Örneğin kullanıcı henüz oy vermemiş olabilir.
    return Object.hasOwn(result, "data") ? result.data : result;
}

export function requestFailed(xhr, reason) {
    const { status, responseJSON } = xhr;

    if (reason === "canceled") throw apiError(status, "Lütfen giriş yapın.");
    if (reason === "abort") throw apiError(status, "Yükleme iptal edildi.");
    if (reason === "timeout") throw apiError(status, "İstek zaman aşımına uğradı. Tekrar deneyin.");
    if (!status) throw new DOMException("Sunucuya ulaşılamadı. Lütfen tekrar deneyin.", "NetworkError");

    if (status === 401 && !responseJSON?.errorMessage) {
        throw apiError(status, "Oturumunuz sona erdi. Lütfen yeniden giriş yapın.");
    }
    if (status === 403) throw apiError(status, "Bu işlem için yetkiniz yok.");
    if (status === 413) throw apiError(status, "Dosya sunucunun yükleme sınırını aşıyor.");
    throw apiError(status, responseJSON?.errorMessage);
}
