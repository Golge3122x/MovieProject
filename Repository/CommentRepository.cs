using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Repository
{
    public class CommentRepository: ICommentRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public CommentRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: COMMENT LIST :..
        public async Task<IEnumerable<CommentListDTO>> CommentLIST(int? movieID = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                if (movieID == null)
                    return await con.QueryAsync<CommentListDTO>(SP_COMMENT_LIST, commandType: CommandType.StoredProcedure);

                const string query = """
                    SELECT c.CommentID, c.UserID, dbo.fnGetUserNameByID(c.UserID) AS UserName,
                           c.MovieID, dbo.fnGetMovieNameByID(c.MovieID) AS MovieName,
                           c.CommentTitle, c.Comment, c.CreateDate, c.ModifyDate
                    FROM dbo.Comments c
                    WHERE c.MovieID = @MovieID
                    ORDER BY c.CreateDate DESC, c.CommentID DESC
                    """;
                return await con.QueryAsync<CommentListDTO>(query, new { MovieID = movieID });
            }
        }
        #endregion

        #region ..: COMMENT SAVE :..
        public async Task<ResultDTO> CommentSAVE(int commentID, int userID, int movieID, string commentTitle, string comment)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    CommentID = commentID,
                    UserID = userID,
                    MovieID = movieID,
                    CommentTitle = commentTitle,
                    Comment = comment
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_COMMENT_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: COMMENT DELETE :..
        public async Task<ResultDTO> CommentDELETE(int commentID, int ActiveUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    CommentID = commentID,
                    ActiveUserID = ActiveUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_COMMENT_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_COMMENT_LIST = "dbo.spCommentLIST";
        private readonly string SP_COMMENT_SAVE = "dbo.spCommentSAVE";
        private readonly string SP_COMMENT_DELETE = "dbo.spCommentDELETE";
    }
}
