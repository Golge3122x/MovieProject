using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection.Emit;
using System.Text;
using System.Threading.Tasks;

namespace Repository
{
    public class DirectorRepository: IDirectorRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public DirectorRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: DIRECTOR LIST :..
        public async Task<IEnumerable<DirectorListDTO>> DirectorLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<DirectorListDTO>(SP_DIRECTOR_LIST, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: DIRECTOR SELECT :..
        public async Task<DirectorDTO> DirectorSELECT(int directorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    DirectorID = directorID
                };
                using var results = await con.QueryMultipleAsync("""
                    SELECT DirectorID, FirstName, LastName, CONCAT(FirstName, ' ', LastName) AS FullName,
                           Biography, BirthDate, PhotoPath FROM dbo.Directors WHERE DirectorID = @DirectorID;
                    SELECT MovieID, DirectorID FROM dbo.MovieDirectors WHERE DirectorID = @DirectorID;
                    """, parameters);
                var director = await results.ReadSingleAsync<DirectorDTO>();
                director.Films = await results.ReadAsync<MovieDirectorDTO>();
                return director;
            }
        }
        #endregion

        #region ..: DIRECTOR SAVE :..
        public async Task<ResultDTO> DirectorSAVE(int activeUserID, int directorID, string firstName, string lastName, string? biography, DateOnly? birthDate, string? photoPath)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    DirectorID = directorID,
                    FirstName = firstName,
                    LastName = lastName,
                    Biography = biography,
                    BirthDate = birthDate?.ToDateTime(TimeOnly.MinValue),
                    PhotoPath = photoPath
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_DIRECTOR_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: DIRECTOR DELETE :..
        public async Task<ResultDTO> DirectorDELETE(int activeUserID, int directorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    DirectorID = directorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_DIRECTOR_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_DIRECTOR_LIST = "spDirectorLIST";
        private readonly string SP_DIRECTOR_SAVE = "spDirectorSAVE";
        private readonly string SP_DIRECTOR_DELETE = "spDirectorDELETE";
    }
}
