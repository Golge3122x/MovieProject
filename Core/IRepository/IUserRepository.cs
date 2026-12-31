using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IUserRepository
    {
        Task<LoginDTO> Login(string username, string password);
        Task<ResultDTO> UserCheck(int activeUserID);
        Task<ResultDTO> UserLogout(int activeUserID, Guid refreshToken, bool logoutAllDevices);
        Task<RefreshTokenDTO> RefreshTokenCheck(Guid refreshToken, int activeUserID);
        Task<IEnumerable<UserListDTO>> UserLIST();
        Task<UserDTO> UserSELECT(int userID);
        Task<ResultDTO> UserSAVE(int activeUserId, int userID, string userName, string firstName, string lastName, string email, string? password, bool? roleID = null);
        Task<ResultDTO> UserDELETE(int userID, int activeUserID);
        Task<IEnumerable<UserLikedMovieListDTO>> UserLikedMovieLIST(int activeUserID);
        
    }
}
