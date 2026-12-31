using Core.DTOs;
using Core.IRepository;
using Core.IService;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Service
{
    public class UserService: IUserService
    {
        private readonly IUserRepository _userRepository;
        public UserService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }
        public async Task<LoginDTO> Login(string username, string password)
        {
            return await _userRepository.Login(username, password);
        }
        public async Task<ResultDTO> UserCheck(int activeUserID)
        {
            return await _userRepository.UserCheck(activeUserID);
        }
        public async Task<ResultDTO> UserLogout(int activeUserID, Guid refreshToken, bool logoutAllDevices)
        {
            return await _userRepository.UserLogout(activeUserID, refreshToken, logoutAllDevices);
        }
        public async Task<RefreshTokenDTO> RefreshTokenCheck(Guid refreshToken, int activeUserID)
        {
            return await _userRepository.RefreshTokenCheck(refreshToken, activeUserID);
        }
        public async Task<IEnumerable<UserListDTO>> UserLIST()
        {
            return await _userRepository.UserLIST();
        }
        public async Task<UserDTO> UserSELECT(int userID)
        {
            return await _userRepository.UserSELECT(userID);
        }
        public async Task<ResultDTO> UserSAVE(int activeUserId, int userID, string userName, string firstName, string lastName, string email, string? password, bool? roleID = null)
        {
            return await _userRepository.UserSAVE(activeUserId, userID, userName, firstName, lastName, email, password, roleID);
        }
        public async Task<ResultDTO> UserDELETE(int userID, int activeUserID)
        {
            return await _userRepository.UserDELETE(userID, activeUserID);
        }
        public async Task<IEnumerable<UserLikedMovieListDTO>> UserLikedMovieLIST(int activeUserID)
        {
            return await _userRepository.UserLikedMovieLIST(activeUserID);
        }
    }
}
