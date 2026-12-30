using Core.DTOs;
using Core.IRepository;
using Core.IService;

namespace Service;

public class SeriesService(ISeriesRepository repository) : ISeriesService
{
    public Task<SeasonDTO[]> List(int movieID, int? activeUserID)
        => repository.List(movieID, activeUserID);

    public Task<SeriesSaveResult?> SaveSeason(SeasonDTO season, int activeUserID)
        => repository.SaveSeason(season, activeUserID);

    public Task<SeriesSaveResult?> SaveEpisode(EpisodeDTO episode, int activeUserID)
        => repository.SaveEpisode(episode, activeUserID);

    public Task<EpisodeDTO[]> DeleteSeason(int seasonID, int activeUserID)
        => repository.DeleteSeason(seasonID, activeUserID);

    public Task<EpisodeDTO[]> DeleteEpisode(int episodeID, int activeUserID)
        => repository.DeleteEpisode(episodeID, activeUserID);

    public Task Publish(int episodeID, bool isPublished, int activeUserID)
        => repository.Publish(episodeID, isPublished, activeUserID);

    public Task<EpisodeDTO?> Episode(int episodeID)
        => repository.Episode(episodeID);

    public Task<EpisodeVideoDTO[]> VideoLocations(int? movieID, int? episodeID)
        => repository.VideoLocations(movieID, episodeID);

    public Task<EpisodeVideoDTO[]> VideoTransfers(int[] activeIDs, bool includeReady, int activeUserID)
        => repository.VideoTransfers(activeIDs, includeReady, activeUserID);

    public Task<bool> FinishVideo(int episodeID, string previousPath, string path, int durationSeconds, int activeUserID)
        => repository.FinishVideo(episodeID, previousPath, path, durationSeconds, activeUserID);
}
