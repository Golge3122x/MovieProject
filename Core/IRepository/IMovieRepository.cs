using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IMovieRepository
    {
        Task<IEnumerable<MovieListDTO>> MovieLIST();
        Task<IEnumerable<MovieActivityDTO>> ActivityList();
        Task<int[]> ShowcaseList();
        Task<bool> SaveShowcase(int[] movieIds, int[] previousIds, int activeUserID);
        Task<MovieDTO> MovieSELECT(int movieID);
        Task<bool> IsPosterInUse(string photoPath);
        Task<MovieVideoDTO?> MovieVideo(int movieID);
        Task<IEnumerable<MovieVideoDTO>> PendingVideos(int activeUserID);
        Task<MovieVideoDTO?> PrepareVideo(int movieID, string previousPath, string path, int activeUserID);
        Task<MovieVideoDTO?> PublishVideo(int movieID, string expectedPath, int activeUserID);
        Task<MovieSaveResult> MovieSAVE(int movieID, string movieName, string description, string photoPath, string videoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null, MovieRoleDTO[]? cast = null, bool? isSeries = null, MovieTypeChange? typeChange = null, int[]? directorIDs = null);
        Task<string?> DeleteVideo(int? movieID, int? episodeID, string expectedPath, int activeUserID, bool pending);
        Task<MovieSaveResult> MovieDELETE(int movieID, int activeUserID);
       
    }
}
