using Core.DTOs;
using Core.IRepository;
using Microsoft.Extensions.Configuration;
using Microsoft.Data.SqlClient;
using Dapper;

namespace Repository
{
    public class UserRepository: IUserRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public UserRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: LOGIN :..
        public async Task<LoginDTO> Login(string username, string password)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    UserName = username,
                    Password = password
                };
                return await con.QueryFirstAsync<LoginDTO>(SP_LOGIN_CHECK, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER CHECK :..
        public async Task<ResultDTO> UserCheck(int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_USER_CHECK, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER LOGOUT :..
        public async Task<ResultDTO> UserLogout(int activeUserID, Guid refreshToken, bool logoutAllDevices)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    RefreshToken = refreshToken,
                    LogoutAllDevices = logoutAllDevices
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_USER_LOGOUT, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: REFRESH TOKEN CHECK :..
        public async Task<RefreshTokenDTO> RefreshTokenCheck(Guid refreshToken, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    RefreshToken = refreshToken,
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<RefreshTokenDTO>(SP_REFRESH_TOKEN_CHECK, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER LIST :..
        public async Task<IEnumerable<UserListDTO>> UserLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<UserListDTO>(SP_USER_LIST, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER SELECT :..
        public async Task<UserDTO> UserSELECT(int userID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    UserID = userID
                };
                return await con.QueryFirstAsync<UserDTO>(SP_USER_SELECT, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER SAVE :..
        public async Task<ResultDTO> UserSAVE(int activeUserId, int userID, string userName, string firstName, string lastName, string email, string? password, bool? roleID = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new DynamicParameters(new
                {
                    ActiveUserID = activeUserId,
                    UserID = userID,
                    UserName = userName,
                    FirstName = firstName,
                    LastName = lastName,
                    Email = email,
                    Password = password
                });
                if (roleID.HasValue) parameters.Add("RoleID", roleID.Value);
                return await con.QueryFirstAsync<ResultDTO>(SP_USER_SAVE, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: USER DELETE :..
        public async Task<ResultDTO> UserDELETE(int userID, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    UserID = userID,
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_USER_DELETE, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        }

        #endregion

        #region ..: USER LIKED MOVIE LIST :..
        public async Task<IEnumerable<UserLikedMovieListDTO>> UserLikedMovieLIST(int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID
                };
                return await con.QueryAsync<UserLikedMovieListDTO>(SP_USER_LIKED_MOVIE_LIST, parameters, commandType: System.Data.CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_LOGIN_CHECK = "dbo.spLoginCheck";
        private readonly string SP_USER_CHECK = "dbo.spUserCheck";
        private readonly string SP_USER_LOGOUT = "dbo.spUserLogout";
        private readonly string SP_REFRESH_TOKEN_CHECK = "dbo.spRefreshTokenCheck";
        private readonly string SP_USER_LIST = "dbo.spUserLIST";
        private readonly string SP_USER_SELECT = "dbo.spUserSELECT";
        private readonly string SP_USER_SAVE = "dbo.spUserSAVE";
        private readonly string SP_USER_DELETE = "dbo.spUserDELETE";
        private readonly string SP_USER_LIKED_MOVIE_LIST = "dbo.spUserLikedMovieLIST";
    }
}
