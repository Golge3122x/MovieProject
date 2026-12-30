using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;

namespace Repository;

public sealed class SeriesRepository(IConfiguration configuration) : ISeriesRepository
{
    private SqlConnection Connect() => new(configuration.GetConnectionString("DBConnection"));
    private const CommandType Procedure = CommandType.StoredProcedure;

    public async Task<SeasonDTO[]> List(int movieID, int? activeUserID)
    {
        using var db = Connect();
        using var results = await db.QueryMultipleAsync("dbo.spSeriesLIST", new { movieID, activeUserID }, commandType: Procedure);
        var seasons = (await results.ReadAsync<SeasonDTO>()).ToArray();
        var episodes = (await results.ReadAsync<EpisodeDTO>()).ToLookup(e => e.SeasonID);
        foreach (var season in seasons) season.Episodes.AddRange(episodes[season.SeasonID]);
        return seasons;
    }

    public async Task<SeriesSaveResult?> SaveSeason(SeasonDTO season, int activeUserID)
    {
        using var db = Connect();
        return await db.QuerySingleOrDefaultAsync<SeriesSaveResult>("dbo.spSeasonSAVE", new {
            activeUserID, season.MovieID, season.SeasonID, season.SeasonNumber, season.SeasonName,
            season.Description, season.ReleaseDate, season.PhotoPath
        }, commandType: Procedure);
    }

    public async Task<SeriesSaveResult?> SaveEpisode(EpisodeDTO episode, int activeUserID)
    {
        using var db = Connect();
        return await db.QuerySingleOrDefaultAsync<SeriesSaveResult>("dbo.spEpisodeSAVE", new {
            activeUserID, episode.EpisodeID, episode.SeasonID, episode.EpisodeNumber,
            EpisodeName = episode.EpisodeName.Trim(), episode.Description, episode.ReleaseDate,
            episode.PhotoPath, episode.EpisodeIMDBPoint
        }, commandType: Procedure);
    }

    public async Task<EpisodeDTO[]> DeleteSeason(int seasonID, int activeUserID)
    {
        using var db = Connect();
        return (await db.QueryAsync<EpisodeDTO>("dbo.spSeasonDELETE", new { seasonID, activeUserID }, commandType: Procedure)).ToArray();
    }

    public async Task<EpisodeDTO[]> DeleteEpisode(int episodeID, int activeUserID)
    {
        using var db = Connect();
        return (await db.QueryAsync<EpisodeDTO>("dbo.spEpisodeDELETE", new { episodeID, activeUserID }, commandType: Procedure)).ToArray();
    }

    public async Task Publish(int episodeID, bool isPublished, int activeUserID)
    {
        using var db = Connect();
        // Turkish_CI_AS karşılaştırmasında küçük i ve büyük I farklı harflerdir.
        await db.ExecuteAsync("dbo.spEpisodePublish", new
        {
            ActiveUserID = activeUserID,
            EpisodeID = episodeID,
            IsPublished = isPublished
        }, commandType: Procedure);
    }

    public async Task<EpisodeDTO?> Episode(int episodeID)
    {
        using var db = Connect();
        return await db.QuerySingleOrDefaultAsync<EpisodeDTO>(
            "SELECT EpisodeID, EpisodeName, VideoPath, IsPublished, DurationSeconds FROM dbo.Episodes WHERE EpisodeID=@episodeID",
            new { episodeID });
    }

    public async Task<EpisodeVideoDTO[]> VideoLocations(int? movieID, int? episodeID)
    {
        using var db = Connect();
        var rows = await db.QueryAsync<EpisodeVideoDTO>("""
            SELECT m.MovieID, m.MovieName, s.SeasonNumber, e.EpisodeID, e.EpisodeNumber
            FROM dbo.Episodes e
            JOIN dbo.Seasons s ON s.SeasonID = e.SeasonID
            JOIN dbo.Movies m ON m.MovieID = s.MovieID
            WHERE (@MovieID IS NULL OR s.MovieID = @MovieID)
              AND (@EpisodeID IS NULL OR e.EpisodeID = @EpisodeID)
              AND (@EpisodeID IS NOT NULL OR NULLIF(e.VideoPath, N'') IS NOT NULL)
            """, new { MovieID = movieID, EpisodeID = episodeID });
        return rows.ToArray();
    }

    public async Task<EpisodeVideoDTO[]> VideoTransfers(int[] activeIDs, bool includeReady, int activeUserID)
    {
        using var db = Connect();
        var rows = await db.QueryAsync<EpisodeVideoDTO>("""
            SELECT m.MovieID, m.MovieName, s.SeasonNumber, e.EpisodeID, e.EpisodeNumber,
                   e.EpisodeName, e.VideoPath, e.IsPublished
            FROM dbo.Episodes e
            JOIN dbo.Seasons s ON s.SeasonID = e.SeasonID
            JOIN dbo.Movies m ON m.MovieID = s.MovieID
            WHERE (e.EpisodeID IN @ActiveIDs OR
                  (@IncludeReady = 1 AND e.IsPublished = 0 AND NULLIF(e.VideoPath, N'') IS NOT NULL))
              AND EXISTS (SELECT 1 FROM dbo.Users WHERE UserID = @ActiveUserID AND RoleID = 1 AND Active = 1)
            """, new { ActiveIDs = activeIDs, IncludeReady = includeReady, ActiveUserID = activeUserID });
        return rows.ToArray();
    }

    public async Task<bool> FinishVideo(int episodeID, string previousPath, string path, int durationSeconds, int activeUserID)
    {
        using var db = Connect();
        return await db.ExecuteScalarAsync<bool>("dbo.spEpisodeVideoUPDATE",
            new { episodeID, previousPath, path, durationSeconds, activeUserID }, commandType: Procedure);
    }
}
