using Core.DTOs;

namespace Core.IRepository;

public interface ISeriesRepository
{
    Task<SeasonDTO[]> List(int movieID, int? activeUserID);
    Task<SeriesSaveResult?> SaveSeason(SeasonDTO season, int activeUserID);
    Task<SeriesSaveResult?> SaveEpisode(EpisodeDTO episode, int activeUserID);
    Task<EpisodeDTO[]> DeleteSeason(int seasonID, int activeUserID);
    Task<EpisodeDTO[]> DeleteEpisode(int episodeID, int activeUserID);
    Task Publish(int episodeID, bool isPublished, int activeUserID);
    Task<EpisodeDTO?> Episode(int episodeID);
    Task<EpisodeVideoDTO[]> VideoLocations(int? movieID, int? episodeID);
    Task<EpisodeVideoDTO[]> VideoTransfers(int[] activeIDs, bool includeReady, int activeUserID);
    Task<bool> FinishVideo(int episodeID, string previousPath, string path, int durationSeconds, int activeUserID);
}
